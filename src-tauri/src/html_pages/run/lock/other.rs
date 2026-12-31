//! The lock of the other systems, where Strander is built and tested: everything goes by way of a server that is not there.

use webkit2gtk::WebViewExt;
use wry::{ProxyConfig, ProxyEndpoint, WebView, WebViewBuilder, WebViewExtUnix};

use crate::html_pages::run::RunError;
use crate::no_network;

pub(in crate::html_pages::run) struct Lock;

pub(in crate::html_pages::run) fn ready(then: impl FnOnce(Result<Lock, RunError>) + 'static) {
    then(Ok(Lock));
}

pub(in crate::html_pages::run) fn end(view: &WebView) {
    view.webview().terminate_web_process();
}

#[expect(clippy::unused_self, reason = "the lock of macOS has rules in it")]
impl Lock {
    /// Leads everything there.
    pub(in crate::html_pages::run) fn on<'b>(
        &self,
        builder: WebViewBuilder<'b>,
    ) -> WebViewBuilder<'b> {
        builder.with_proxy_config(ProxyConfig::Http(ProxyEndpoint {
            host: no_network::HOST.to_owned(),
            port: no_network::PORT.to_owned(),
        }))
    }

    #[expect(clippy::unnecessary_wraps, reason = "the lock of macOS can fail here")]
    pub(in crate::html_pages::run) fn after(&self, _: &WebView) -> Result<(), RunError> {
        Ok(())
    }
}
