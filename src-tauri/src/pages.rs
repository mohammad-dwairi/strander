//! Serves the pages of HTML under a scheme of their own, each as one sealed file, for the frame that draws it. The page of the
//! app never gets the file, and the file never gets anything of the app.

use strander_core::pages::{self, HEADERS, Look, POLICY};
use strander_core::records::{Content, Records};
use strander_core::values::Id;
use tauri::http::{Request, Response, StatusCode, Uri};
use tauri::{Builder, Manager, Runtime, UriSchemeContext, UriSchemeResponder, Url};

/// `frame-src` of the content policy in `tauri.conf.json` names it too.
pub const SCHEME: &str = "page";
const HOST: &str = "localhost";

/// Adds the scheme to the app.
pub fn serve<R: Runtime>(builder: Builder<R>) -> Builder<R> {
    builder.register_asynchronous_uri_scheme_protocol(SCHEME, answer)
}

/// Whether an address is one of a page, which a frame may load.
pub(crate) fn is_page(url: &Url) -> bool {
    url.scheme() == SCHEME && url.host_str() == Some(HOST) && url.port().is_none()
}

fn answer<R: Runtime>(
    context: UriSchemeContext<'_, R>,
    request: Request<Vec<u8>>,
    responder: UriSchemeResponder,
) {
    let records = context.app_handle().state::<Records>().inner().clone();
    tauri::async_runtime::spawn(async move {
        let page = page(&records, request.uri()).await;
        responder.respond(sealed(page));
    });
}

/// The whole file, or one without a word when there is no such page.
fn sealed(page: Option<String>) -> Response<Vec<u8>> {
    let status = match page {
        Some(_) => StatusCode::OK,
        None => StatusCode::NOT_FOUND,
    };
    let headers = HEADERS.iter().fold(
        Response::builder()
            .status(status)
            .header("Content-Security-Policy", POLICY)
            .header("Cache-Control", "no-store"),
        |response, (name, value)| response.header(*name, *value),
    );
    headers
        .body(page.unwrap_or_default().into_bytes())
        .expect("the headers are valid")
}

/// The page that an address names: `page://localhost/<workspace>/<project, or ->/<page>?theme=light&project=teal`.
async fn page(records: &Records, address: &Uri) -> Option<String> {
    let mut parts = address.path().trim_start_matches('/').split('/');
    let workspace = Id::parse(parts.next()?)?;
    let project = match parts.next()? {
        "-" => None,
        project => Some(Id::parse(project)?),
    };
    let id = Id::parse(parts.next()?)?;
    if parts.next().is_some() {
        return None;
    }
    let item = records.read_item(workspace, project, id).await.ok()?;
    let Content::Page(page) = item.details.content else {
        return None;
    };
    let asked = |name: &str| {
        address.query()?.split('&').find_map(|pair| {
            let (key, value) = pair.split_once('=')?;
            (key == name).then_some(value)
        })
    };
    let look = Look {
        is_light: asked("theme") == Some("light"),
        project: asked("project"),
    };
    Some(pages::whole(page.html.as_str(), look))
}

#[cfg(test)]
mod tests {
    use serde_json::{from_value, json};

    use super::*;

    #[test]
    fn should_give_a_page_and_nothing_else() {
        tauri::async_runtime::block_on(give_a_page_and_nothing_else());
    }

    async fn give_a_page_and_nothing_else() {
        let folder = tempfile::tempdir().unwrap();
        let records = Records::new(folder.path());
        let workspace = Id::new();
        records
            .create_workspace(workspace, from_value(json!("Acme")).unwrap())
            .await
            .unwrap();
        let [made, document] = [Id::new(), Id::new()];
        for (id, content) in [
            (made, json!({"kind": "page", "html": "<h1>Prices</h1>"})),
            (document, json!({"kind": "document", "text": "# Prices"})),
        ] {
            let details = from_value(json!({"title": "Prices", "content": content})).unwrap();
            records
                .create_item(workspace, None, id, None, details)
                .await
                .unwrap();
        }
        let ask = async |way: String| page(&records, &way.parse().unwrap()).await;

        let shown = ask(format!(
            "page://localhost/{workspace}/-/{made}?theme=light&project=teal"
        ))
        .await
        .unwrap();
        assert!(shown.contains("<h1>Prices</h1>"));
        assert!(shown.contains("data-theme=\"light\" data-project=\"teal\""));

        for way in [
            format!("page://localhost/{workspace}/-/{document}"),
            format!("page://localhost/{workspace}/{workspace}/{made}"),
            format!("page://localhost/{made}/-/{made}"),
            format!("page://localhost/{workspace}/-/{made}/more"),
            format!("page://localhost/{workspace}/-"),
            "page://localhost/../../etc/passwd".to_owned(),
            "page://localhost/".to_owned(),
        ] {
            assert_eq!(ask(way.clone()).await, None, "{way}");
        }
    }

    #[test]
    fn should_seal_every_answer() {
        for (page, status) in [(Some("<p>".to_owned()), 200), (None, 404)] {
            let answer = sealed(page);

            assert_eq!(answer.status(), status);
            let policy = answer.headers()["content-security-policy"]
                .to_str()
                .unwrap();
            assert!(policy.starts_with("default-src 'none';") && policy.ends_with("; sandbox"));
            assert!(!policy.contains("script") && !policy.contains("connect"));
            assert_eq!(answer.headers()["x-dns-prefetch-control"], "off");
        }
    }

    #[test]
    fn should_know_the_address_of_a_page() {
        let is = |url: &str| is_page(&Url::parse(url).unwrap());

        assert!(is("page://localhost/one"));
        for other in [
            "page://localhost:1/one",
            "page://example.com/one",
            "pages://localhost/one",
            "https://localhost/one",
        ] {
            assert!(!is(other), "{other}");
        }
    }
}
