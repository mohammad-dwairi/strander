//! The lock of the other systems, where Strander is built and tested: everything goes by way of a server that is not there.

use webkit2gtk::WebViewExt;
use wry::{ProxyConfig, ProxyEndpoint, WebView, WebViewBuilder, WebViewExtUnix};

use crate::html_pages::run::RunError;

pub(in crate::html_pages::run) struct Lock;

pub(in crate::html_pages::run) fn ready(then: impl FnOnce(Result<Lock, RunError>) + 'static) {
    then(Ok(Lock));
}

pub(in crate::html_pages::run) fn end(view: &WebView) {
    view.webview().terminate_web_process();
}

#[expect(clippy::unused_self, reason = "the lock of macOS has rules in it")]
impl Lock {
    /// No program of a person can listen on this port, which is the one to discard what comes.
    pub(in crate::html_pages::run) fn on<'b>(
        &self,
        builder: WebViewBuilder<'b>,
    ) -> WebViewBuilder<'b> {
        builder.with_proxy_config(ProxyConfig::Http(ProxyEndpoint {
            host: "127.0.0.1".to_owned(),
            port: "9".to_owned(),
        }))
    }

    #[expect(clippy::unnecessary_wraps, reason = "the lock of macOS can fail here")]
    pub(in crate::html_pages::run) fn after(&self, _: &WebView) -> Result<(), RunError> {
        Ok(())
    }
}
