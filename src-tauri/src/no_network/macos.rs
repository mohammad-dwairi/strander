//! Gives a view of macOS a server that is not there, below what its page can say.

use std::ffi::{CStr, CString, c_char, c_int, c_void};
use std::ptr::null_mut;

use objc2::rc::Retained;
use objc2::{msg_send, sel};
use objc2_foundation::{NSArray, NSObject, NSObjectProtocol};
use objc2_web_kit::WKWebView;

use super::{HOST, PORT};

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
/// Fails when macOS has no such setting.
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

/// The server that is not there, asked to pass everything on.
/// The names of servers are given to it too, and looked up by nobody.
fn proxy() -> Option<Retained<NSObject>> {
    let host = CString::new(HOST).ok()?;
    let port = CString::new(PORT).ok()?;
    // SAFETY: each function is looked up by its name, because a newer macOS could be without one, and has the type that Apple's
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

        let server = Retained::from_raw(endpoint(host.as_ptr(), port.as_ptr()))?;
        let proxy = Retained::from_raw(create(Retained::as_ptr(&server).cast_mut(), null_mut()))?;
        // Without the proxy there is no other way.
        failover(Retained::as_ptr(&proxy).cast_mut(), false);
        Some(proxy)
    }
}
