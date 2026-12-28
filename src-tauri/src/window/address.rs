//! The addresses of the app's own page: where it is served from, and where a window begins, which stands in the address so that a
//! page that is loaded again finds it there.

use strander_core::foundation::values::Id;
use tauri::{Url, WebviewUrl};

use super::open_windows::MAIN;

/// The address the bundled page is served from in a built app.
const BUNDLED_ORIGIN: &str = "tauri://localhost";

/// Where a window begins that is opened beside another one.
pub struct Start<'a> {
    pub workspace: Id,
    pub project: Option<Id>,
    /// The id that the page gives to what it opens.
    pub tab: Option<&'a str>,
    pub codebase: Option<Id>,
}

impl Start<'_> {
    /// The page with all of that in its address, which it reads there also when it is loaded again.
    pub(super) fn address(&self, label: &str) -> WebviewUrl {
        let mut address = Url::parse(BUNDLED_ORIGIN).expect("the bundled origin is a valid URL");
        let mut said = address.query_pairs_mut();
        said.append_pair("window", label);
        said.append_pair("workspace", &self.workspace.to_string());
        for (name, id) in [("project", self.project), ("codebase", self.codebase)] {
            if let Some(id) = id {
                said.append_pair(name, &id.to_string());
            }
        }
        if let Some(tab) = self.tab {
            said.append_pair("tab", tab);
        }
        drop(said);
        WebviewUrl::App(format!("index.html?{}", address.query().unwrap_or_default()).into())
    }
}

/// The page of a window that a launch opens again. Among several each comes back with what was on its screen, and one alone
/// begins with Home.
pub(super) fn address_again(label: &str, is_alone: bool) -> WebviewUrl {
    if is_alone && label == MAIN {
        return WebviewUrl::default();
    }
    let again = if is_alone { "" } else { "&again=yes" };
    WebviewUrl::App(format!("index.html?window={label}{again}").into())
}

/// The origin the page is served from: the development server under `tauri dev`, the bundled page otherwise.
pub(super) fn app_origin(is_dev: bool, dev_url: Option<&Url>) -> Url {
    match dev_url {
        Some(url) if is_dev => url.clone(),
        _ => Url::parse(BUNDLED_ORIGIN).expect("the bundled origin is a valid URL"),
    }
}

/// Compares scheme, host and port. `Url::origin` cannot be used: the `tauri` scheme has an opaque origin, which is
/// equal to no other.
pub(super) fn is_same_origin(url: &Url, origin: &Url) -> bool {
    url.scheme() == origin.scheme()
        && url.host_str() == origin.host_str()
        && url.port_or_known_default() == origin.port_or_known_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn url(text: &str) -> Url {
        Url::parse(text).unwrap()
    }

    #[test]
    fn should_allow_a_page_of_the_bundled_origin() {
        let origin = app_origin(false, None);

        assert!(is_same_origin(&url("tauri://localhost/"), &origin));
        assert!(is_same_origin(
            &url("tauri://localhost/settings?tab=account#top"),
            &origin
        ));
    }

    #[test]
    fn should_refuse_every_other_origin_in_a_built_app() {
        let origin = app_origin(false, Some(&url("http://localhost:1420")));

        for other in [
            "https://example.com/",
            "http://localhost:1420/",
            "tauri://localhost.example.com/",
            "tauri://localhost:1/",
            "tauri://example.com/",
            "asset://localhost/file",
            "about:blank",
            "data:text/html,<p>hello</p>",
            "file:///etc/hosts",
        ] {
            assert!(!is_same_origin(&url(other), &origin), "{other}");
        }
    }

    #[test]
    fn should_allow_only_the_development_server_under_tauri_dev() {
        let origin = app_origin(true, Some(&url("http://localhost:1420")));

        assert!(is_same_origin(&url("http://localhost:1420/main"), &origin));
        for other in [
            "tauri://localhost/",
            "http://localhost:1421/",
            "http://localhost/",
            "https://localhost:1420/",
            "http://127.0.0.1:1420/",
            "http://localhost:1420@example.com/",
            "https://example.com/",
        ] {
            assert!(!is_same_origin(&url(other), &origin), "{other}");
        }
    }

    #[test]
    fn should_say_where_a_window_begins_in_the_address_of_the_page() {
        let [workspace, project, codebase] = [Id::new(), Id::new(), Id::new()];
        let address = |start: Start<'_>| match start.address("window-2") {
            WebviewUrl::App(address) => {
                url(BUNDLED_ORIGIN).join(address.to_str().unwrap()).unwrap()
            }
            _ => panic!("it is a page of the app"),
        };

        let whole = address(Start {
            workspace,
            project: Some(project),
            tab: Some("code:a/b?c&project=#d é"),
            codebase: Some(codebase),
        });
        let short = address(Start {
            workspace,
            project: None,
            tab: None,
            codebase: None,
        });

        assert!(is_same_origin(&whole, &url(BUNDLED_ORIGIN)));
        assert_eq!((whole.path(), whole.fragment()), ("/index.html", None));
        let said: Vec<_> = whole.query_pairs().into_owned().collect();
        let expected = [
            ("window", "window-2".to_owned()),
            ("workspace", workspace.to_string()),
            ("project", project.to_string()),
            ("codebase", codebase.to_string()),
            ("tab", "code:a/b?c&project=#d é".to_owned()),
        ];
        assert_eq!(said, expected.map(|(name, value)| (name.to_owned(), value)));
        assert_eq!(
            short.query(),
            Some(&*format!("window=window-2&workspace={workspace}"))
        );
    }

    #[test]
    fn should_say_in_the_address_whether_a_window_comes_back_as_it_was() {
        let address = |label, is_alone| address_again(label, is_alone).to_string();

        assert_eq!(address("main", true), "index.html");
        assert_eq!(address("window-2", true), "index.html?window=window-2");
        let main = address("main", false);
        assert_eq!(main, "index.html?window=main&again=yes");
    }
}
