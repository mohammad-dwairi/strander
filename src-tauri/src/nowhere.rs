//! Leads everything that a view sends to the network to a server that is not there. A policy says what a page may load, and WebKit
//! can connect to a server without a load, such as when a link is pressed.
//!
//! This is below what a page can say or do: the process of WebKit for the network has it. The files of the app and its commands
//! have schemes of their own, which never get there.

#[cfg(target_os = "macos")]
pub(crate) use macos::lead;

/// The port to discard what comes, on which no program of a person can listen.
#[cfg(not(target_os = "macos"))]
pub(crate) const ADDRESS: &str = "http://127.0.0.1:9";

#[cfg(target_os = "macos")]
mod macos {
    use std::ffi::{CStr, c_char, c_int, c_void};
    use std::ptr::null_mut;

    use objc2::rc::Retained;
    use objc2::{msg_send, sel};
    use objc2_foundation::{NSArray, NSObject, NSObjectProtocol};
    use objc2_web_kit::WKWebView;

    const NETWORK: &CStr = c"/System/Library/Frameworks/Network.framework/Network";
    const RTLD_LAZY: c_int = 1;

    unsafe extern "C" {
        fn dlopen(path: *const c_char, mode: c_int) -> *mut c_void;
        fn dlsym(library: *mut c_void, name: *const c_char) -> *mut c_void;
    }

    type Endpoint = unsafe extern "C" fn(*const c_char, *const c_char) -> *mut NSObject;
    type Proxy = unsafe extern "C" fn(*mut NSObject, *mut NSObject) -> *mut NSObject;
    type Failover = unsafe extern "C" fn(*mut NSObject, bool);

    /// Leads a view there, with everything that shares its store.
    ///
    /// # Errors
    ///
    /// Fails before macOS 14, which cannot do it.
    pub(crate) fn lead(view: &WKWebView) -> Result<(), &'static str> {
        let proxy = proxy().ok_or("this macOS has no such setting")?;
        // SAFETY: this is the thread of the view. The setter takes a list of such proxies, and is asked for first.
        unsafe {
            let store = view.configuration().websiteDataStore();
            if !store.respondsToSelector(sel!(setProxyConfigurations:)) {
                return Err("this WebKit has no such setting");
            }
            let proxies = NSArray::from_retained_slice(&[proxy]);
            let () = msg_send![&store, setProxyConfigurations: &*proxies];
        }
        Ok(())
    }

    /// A server that is asked to pass everything on, at the port to discard what comes, on which no program of a person can listen.
    /// The names of servers are given to it too, and looked up by nobody.
    fn proxy() -> Option<Retained<NSObject>> {
        // SAFETY: each function is looked up by its name, because an older macOS has not all of them, and has the type that Apple's
        // header `Network/proxy_config.h` and `Network/endpoint.h` say. The ones named "create" give an object that the caller owns.
        unsafe {
            let library = dlopen(NETWORK.as_ptr(), RTLD_LAZY);
            if library.is_null() {
                return None;
            }
            let find = |name: &CStr| {
                let found = dlsym(library, name.as_ptr());
                (!found.is_null()).then_some(found)
            };
            let endpoint: Endpoint = std::mem::transmute(find(c"nw_endpoint_create_host")?);
            let create: Proxy = std::mem::transmute(find(c"nw_proxy_config_create_http_connect")?);
            let failover: Failover =
                std::mem::transmute(find(c"nw_proxy_config_set_failover_allowed")?);

            let server = Retained::from_raw(endpoint(c"127.0.0.1".as_ptr(), c"9".as_ptr()))?;
            let proxy =
                Retained::from_raw(create(Retained::as_ptr(&server).cast_mut(), null_mut()))?;
            // Without the proxy there is no other way.
            failover(Retained::as_ptr(&proxy).cast_mut(), false);
            Some(proxy)
        }
    }
}
