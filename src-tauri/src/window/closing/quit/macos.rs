//! Asks in a dialog of macOS, when it asks the app whether to quit.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, OnceLock};

use objc2::ffi::class_addMethod;
use objc2::runtime::{AnyClass, AnyObject, Imp, Sel};
use objc2::{MainThreadMarker, sel};
use objc2_app_kit::{
    NSAlert, NSAlertFirstButtonReturn, NSAlertStyle, NSApplication, NSApplicationTerminateReply,
    NSFloatingWindowLevel,
};
use objc2_foundation::NSString;
use strander_core::terminals::Terminals;
use tauri::{AppHandle, Manager, Wry};

use super::words;

static APP: OnceLock<AppHandle<Wry>> = OnceLock::new();
static IS_ASKING: AtomicBool = AtomicBool::new(false);

type ShouldTerminate =
    extern "C-unwind" fn(&AnyObject, Sel, Option<&NSApplication>) -> NSApplicationTerminateReply;

/// Has the Mac ask before each quit. Tauri's own delegate of the app does not answer that, so the method is added to it.
pub(crate) fn ask_before(app: &AppHandle<Wry>) {
    let answer: ShouldTerminate = should_terminate;
    let is_added = MainThreadMarker::new().is_some_and(|main| {
        let application = NSApplication::sharedApplication(main);
        let Some(delegate) = application.delegate() else {
            return false;
        };
        let object: &AnyObject = (*delegate).as_ref();
        // SAFETY: the function has the parameters and the answer that AppKit documents for this method, which the encoding
        // says too: an unsigned number for the object, the selector and an object. The class is registered and lives on.
        let is_added = unsafe {
            class_addMethod(
                std::ptr::from_ref::<AnyClass>(object.class()).cast_mut(),
                sel!(applicationShouldTerminate:),
                std::mem::transmute::<ShouldTerminate, Imp>(answer),
                c"Q@:@".as_ptr(),
            )
        };
        // AppKit can have looked already at what the delegate answers, and looks again when it is given one.
        application.setDelegate(None);
        application.setDelegate(Some(&delegate));
        is_added.as_bool()
    });
    if !is_added || APP.set(app.clone()).is_err() {
        log::error!("Strander cannot ask before a quit");
    }
}

extern "C-unwind" fn should_terminate(
    _: &AnyObject,
    _: Sel,
    _: Option<&NSApplication>,
) -> NSApplicationTerminateReply {
    let terminals = APP.get().and_then(AppHandle::try_state::<Arc<Terminals>>);
    let running = terminals.map(|terminals| {
        let running = terminals.running().into_iter();
        let mut names: Vec<_> = running.map(|one| one.program).collect();
        names.sort();
        names
    });
    let Some(words) = running.and_then(|running| words(&running)) else {
        return NSApplicationTerminateReply::TerminateNow;
    };
    // Quit once more while the question is there, such as from the Dock.
    if IS_ASKING.swap(true, Ordering::AcqRel) {
        return NSApplicationTerminateReply::TerminateCancel;
    }
    let quits = MainThreadMarker::new().is_none_or(|main| ask(main, &words));
    IS_ASKING.store(false, Ordering::Release);
    if quits {
        NSApplicationTerminateReply::TerminateNow
    } else {
        NSApplicationTerminateReply::TerminateCancel
    }
}

/// Shows the question and waits for the answer. What runs goes on meanwhile.
fn ask(main: MainThreadMarker, words: &str) -> bool {
    // The person can be in another app, and quit from the Dock.
    #[expect(
        deprecated,
        reason = "the new one only asks, and macOS can leave Strander behind"
    )]
    NSApplication::sharedApplication(main).activateIgnoringOtherApps(true);
    let alert = NSAlert::new(main);
    alert.setAlertStyle(NSAlertStyle::Warning);
    alert.setMessageText(&NSString::from_str("Quit Strander?"));
    alert.setInformativeText(&NSString::from_str(words));
    alert.addButtonWithTitle(&NSString::from_str("Quit"));
    // Escape presses the one with this name.
    alert.addButtonWithTitle(&NSString::from_str("Cancel"));
    // Above the windows of other apps. The Mac ignores a second quit meanwhile, so whoever does not see the question would
    // see nothing happen.
    alert.window().setLevel(NSFloatingWindowLevel);
    alert.runModal() == NSAlertFirstButtonReturn
}
