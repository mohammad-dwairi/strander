//! The lock of macOS, which WebKit's process for the network keeps, and not the page. It is made of three:
//!
//! - Rules that refuse every load.
//! - A store that connects to nothing ahead of time. WebKit does so for a link that is pressed, also by code, before it asks
//!   whether the link may be followed, and no rule is asked about it.
//! - A server that is not there, [`no_network`], to which everything else would go.

use std::cell::Cell;
use std::ptr::NonNull;

use block2::RcBlock;
use objc2::rc::{Allocated, Retained};
use objc2::runtime::{AnyClass, AnyObject, Bool};
use objc2::{ClassType, MainThreadMarker, msg_send, sel};
use objc2_foundation::{NSError, NSObjectProtocol, NSString};
use objc2_web_kit::{
    WKContentRuleList, WKContentRuleListStore, WKWebViewConfiguration, WKWebsiteDataStore,
};
use wry::{WebView, WebViewBuilder, WebViewBuilderExtMacos, WebViewExtMacOS};

use crate::html_pages::run::RunError;
use crate::no_network;

/// Nothing is loaded but the page itself.
const RULES: &str = r#"[
  {"trigger": {"url-filter": ".*"}, "action": {"type": "block"}},
  {"trigger": {"url-filter": "^page://localhost/$"}, "action": {"type": "ignore-previous-rules"}}
]"#;

pub(in crate::html_pages::run) struct Lock {
    rules: Retained<WKContentRuleList>,
    store: Retained<WKWebsiteDataStore>,
    main: MainThreadMarker,
}

fn no_lock(why: &str) -> RunError {
    RunError::NoLock(why.to_owned())
}

/// A store that keeps nothing and connects to nothing ahead of time, or nothing when this WebKit cannot say so.
fn store() -> Option<Retained<WKWebsiteDataStore>> {
    let class = AnyClass::get(c"_WKWebsiteDataStoreConfiguration")?;
    // SAFETY: this is the main thread. The class is WebKit's own and in no header, so each method is asked for before it is
    // called, with the types that WebKit's source gives them. An object that `init` begins is the caller's.
    unsafe {
        if class
            .instance_method(sel!(initNonPersistentConfiguration))
            .is_none()
            || class
                .instance_method(sel!(setAllowsServerPreconnect:))
                .is_none()
            || WKWebsiteDataStore::class()
                .instance_method(sel!(_initWithConfiguration:))
                .is_none()
        {
            return None;
        }
        let settings: Allocated<AnyObject> = msg_send![class, alloc];
        let settings: Option<Retained<AnyObject>> =
            msg_send![settings, initNonPersistentConfiguration];
        let settings = settings?;
        let () = msg_send![&settings, setAllowsServerPreconnect: Bool::NO];
        let connects: Bool = msg_send![&settings, allowsServerPreconnect];
        let store: Allocated<WKWebsiteDataStore> = msg_send![WKWebsiteDataStore::class(), alloc];
        let store: Option<Retained<WKWebsiteDataStore>> =
            msg_send![store, _initWithConfiguration: &*settings];
        store.filter(|store| !connects.as_bool() && !store.isPersistent())
    }
}

/// Has the lock made and hands it on, on the main thread. Without one of its parts there is an error, and no page is run.
pub(in crate::html_pages::run) fn ready(then: impl FnOnce(Result<Lock, RunError>) + 'static) {
    let Some(main) = MainThreadMarker::new() else {
        return then(Err(no_lock("this is not the main thread")));
    };
    let Some(quiet) = store() else {
        return then(Err(no_lock("WebKit cannot be told to connect to nothing")));
    };
    // SAFETY: this is the main thread, and nothing else is asked of the caller.
    let Some(store) = (unsafe { WKContentRuleListStore::defaultStore(main) }) else {
        return then(Err(no_lock("WebKit keeps no rules")));
    };
    let then = Cell::new(Some(then));
    let made = RcBlock::new(move |rules: *mut WKContentRuleList, error: *mut NSError| {
        // SAFETY: WebKit gives each as an object that lives for this call, or as null. The rules are retained.
        let (rules, error) = unsafe {
            (
                Retained::retain(rules),
                NonNull::new(error).map(|error| error.as_ref().localizedDescription().to_string()),
            )
        };
        if let Some(then) = then.take() {
            then(
                rules
                    .map(|rules| Lock {
                        rules,
                        store: quiet.clone(),
                        main,
                    })
                    .ok_or_else(|| {
                        RunError::NoLock(error.unwrap_or_else(|| "WebKit made no rules".to_owned()))
                    }),
            );
        }
    });
    // SAFETY: neither the name, the rules nor the block is null, and WebKit calls the block once, on the main thread.
    unsafe {
        store.compileContentRuleListForIdentifier_encodedContentRuleList_completionHandler(
            Some(&NSString::from_str("strander-pages")),
            Some(&NSString::from_str(RULES)),
            Some(&made),
        );
    }
}

/// Ends the process of a view. WebKit does it by itself too, but not at once when the code never rests.
pub(in crate::html_pages::run) fn end(view: &WebView) {
    let view = view.webview();
    // SAFETY: this is the main thread, and the method, which takes nothing, is asked for first.
    unsafe {
        if view.respondsToSelector(sel!(_killWebContentProcessAndResetState)) {
            let _: () = msg_send![&view, _killWebContentProcessAndResetState];
        }
    }
}

impl Lock {
    /// Gives the view its store, which it has from its beginning.
    pub(in crate::html_pages::run) fn on<'b>(
        &self,
        builder: WebViewBuilder<'b>,
    ) -> WebViewBuilder<'b> {
        // SAFETY: this is the main thread, and the store lives.
        let settings = unsafe {
            let settings = WKWebViewConfiguration::new(self.main);
            settings.setWebsiteDataStore(&self.store);
            settings
        };
        builder.with_webview_configuration(settings)
    }

    /// Sets the rest before the view loads anything, and turns off calls between browsers, which are no load.
    pub(in crate::html_pages::run) fn after(&self, view: &WebView) -> Result<(), RunError> {
        let view = view.webview();
        no_network::lead(&view).map_err(no_lock)?;
        // SAFETY: the view was made just now on this thread, the main one. The setter takes one flag, and is asked for first.
        unsafe {
            let settings = view.configuration();
            settings
                .userContentController()
                .addContentRuleList(&self.rules);
            let settings = settings.preferences();
            if settings.respondsToSelector(sel!(_setPeerConnectionEnabled:)) {
                let _: () = msg_send![&settings, _setPeerConnectionEnabled: false];
            }
        }
        Ok(())
    }
}
