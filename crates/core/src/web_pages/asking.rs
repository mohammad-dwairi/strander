use std::io::Read;
use std::net::IpAddr;
use std::sync::{Arc, LazyLock};
use std::time::Duration;

use rustls::crypto::{CryptoProvider, aws_lc_rs};
use ureq::http::header::{CONTENT_TYPE, HeaderMap};
use ureq::tls::{RootCerts, TlsConfig, TlsProvider};
use ureq::unversioned::transport::DefaultConnector;
use ureq::{Agent, ResponseExt};

use super::public::Lookup;
use super::reading::{self, Said};
use super::{WebError, WebPage};
use crate::foundation::values::WebAddress;

/// How long a page can take, and then its picture.
const PATIENCE: [Duration; 2] = [Duration::from_secs(10), Duration::from_secs(6)];
const MOST_REDIRECTS: u32 = 5;
/// What is read of a page, in bytes. What it says of itself stands at its start.
const MOST_OF_PAGE: u64 = 1_000_000;
/// The largest picture, in bytes.
const MOST_OF_PICTURE: u64 = 2_000_000;

/// It says what asks, and nothing of the person nor of their Mac.
const WHO_ASKS: &str = "Mozilla/5.0 (compatible; Strander)";

/// Asks for a page and then for the picture that it names, wherever that is, of the addresses that `is_asked` allows.
pub(super) fn ask(address: &WebAddress, is_asked: fn(IpAddr) -> bool) -> Result<WebPage, WebError> {
    let agent = agent(is_asked);
    let mut answer = (agent.get(address.without_part()))
        .config()
        .timeout_global(Some(PATIENCE[0]))
        .accept("text/html,application/xhtml+xml")
        .build()
        .call()?;
    let at = WebAddress::parse(&answer.get_uri().to_string()).ok_or(WebError::NoPreview)?;
    if !answer.status().is_success() || leads_to_sign_in(address, &at) {
        return Err(WebError::NoPreview);
    }
    let kind = kind_of(answer.headers());
    if !kind.starts_with("text/html") && !kind.starts_with("application/xhtml+xml") {
        return Err(WebError::NoPage);
    }
    let page = read(answer.body_mut().as_reader(), MOST_OF_PAGE)?;
    let Said {
        title,
        summary,
        picture,
    } = reading::read(&reading::decode(&page, &kind));
    if title.is_none() && summary.is_none() {
        return Err(WebError::NoPreview);
    }
    // A page without its picture says enough.
    let picture = picture
        .and_then(|written| at.join(&written))
        .and_then(|address| ask_for_picture(&agent, &address));
    Ok(WebPage {
        title,
        summary,
        picture,
    })
}

fn ask_for_picture(agent: &Agent, address: &WebAddress) -> Option<Vec<u8>> {
    let mut answer = (agent.get(address.without_part()))
        .config()
        .timeout_global(Some(PATIENCE[1]))
        .accept("image/png,image/jpeg,image/webp,image/gif")
        .build()
        .call()
        .ok()?;
    if !answer.status().is_success() {
        return None;
    }
    // One that is larger is read one byte too far, and is none then.
    let bytes = read(answer.body_mut().as_reader(), MOST_OF_PICTURE + 1).ok()?;
    let is_whole = u64::try_from(bytes.len()).is_ok_and(|length| length <= MOST_OF_PICTURE);
    (is_whole && reading::is_picture(&bytes)).then_some(bytes)
}

/// It keeps nothing: no cookie, no answer and no connection.
fn agent(is_asked: fn(IpAddr) -> bool) -> Agent {
    static CRYPTO: LazyLock<Arc<CryptoProvider>> =
        LazyLock::new(|| Arc::new(aws_lc_rs::default_provider()));
    let tls = TlsConfig::builder()
        .provider(TlsProvider::Rustls)
        .root_certs(RootCerts::PlatformVerifier)
        .unversioned_rustls_crypto_provider(Arc::clone(&CRYPTO))
        .build();
    let config = Agent::config_builder()
        .tls_config(tls)
        // It would else be read from the environment.
        .proxy(None)
        .http_status_as_error(false)
        .max_redirects(MOST_REDIRECTS)
        .user_agent(WHO_ASKS)
        .build();
    Agent::with_parts(config, DefaultConnector::default(), Lookup { is_asked })
}

fn read(body: impl Read, most: u64) -> Result<Vec<u8>, WebError> {
    let mut bytes = Vec::new();
    match body.take(most).read_to_end(&mut bytes) {
        Ok(_) => Ok(bytes),
        Err(error) => Err(ureq::Error::from(error).into()),
    }
}

fn kind_of(headers: &HeaderMap) -> String {
    let kind = headers
        .get(CONTENT_TYPE)
        .and_then(|kind| kind.to_str().ok());
    kind.unwrap_or("text/html").to_ascii_lowercase()
}

/// Whether a site answered with the page where one signs in, whose title says nothing of the page that was asked for.
fn leads_to_sign_in(asked: &WebAddress, at: &WebAddress) -> bool {
    let is_for_that = |address: &WebAddress| {
        address.path().to_ascii_lowercase().split('/').any(|part| {
            matches!(
                part,
                "login" | "signin" | "sign-in" | "sign_in" | "sso" | "auth" | "oauth" | "oauth2"
            )
        })
    };
    let is_elsewhere = asked.host() != at.host() || asked.path() != at.path();
    is_elsewhere && is_for_that(at) && !is_for_that(asked)
}

#[cfg(test)]
mod tests {
    use std::collections::HashMap;
    use std::io::{BufRead, BufReader, Write};
    use std::net::TcpListener;
    use std::sync::Mutex;
    use std::thread;

    use super::super::public::is_public;
    use super::*;

    const PNG: &[u8] = b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR\0\0\x02\0\0\0\x01\0\x08\x02\0\0\0";

    /// A site on this machine that gives `answers` by their ways, and keeps what it was asked.
    fn site(answers: &[(&'static str, Vec<u8>)]) -> (String, Arc<Mutex<Vec<String>>>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let address = format!("http://{}", listener.local_addr().unwrap());
        let asked = Arc::new(Mutex::new(Vec::new()));
        let (answers, kept) = (
            HashMap::<_, _>::from_iter(answers.to_vec()),
            Arc::clone(&asked),
        );
        thread::spawn(move || {
            for stream in listener.incoming() {
                let mut stream = stream.unwrap();
                let lines: Vec<_> = (BufReader::new(&stream).lines())
                    .map_while(Result::ok)
                    .take_while(|line| !line.is_empty())
                    .collect();
                let way = lines[0].split(' ').nth(1).unwrap().to_owned();
                kept.lock().unwrap().push(lines.join("\n"));
                let none = b"HTTP/1.1 404 None\r\nconnection: close\r\n\r\n".to_vec();
                stream
                    .write_all(answers.get(way.as_str()).unwrap_or(&none))
                    .ok();
            }
        });
        (address, asked)
    }

    fn answer(kind: &str, body: &[u8]) -> Vec<u8> {
        let head = format!("HTTP/1.1 200 OK\r\ncontent-type: {kind}\r\nconnection: close\r\n\r\n");
        [head.as_bytes(), body].concat()
    }

    fn to(place: &str) -> Vec<u8> {
        format!("HTTP/1.1 302 Found\r\nlocation: {place}\r\nconnection: close\r\n\r\n").into()
    }

    fn asks(site: &str, way: &str) -> Result<WebPage, WebError> {
        ask(&WebAddress::parse(&format!("{site}{way}")).unwrap(), |_| {
            true
        })
    }

    #[test]
    fn should_read_a_page_and_its_picture_and_say_nothing_of_the_person() {
        let html = br#"<title>Raft</title><meta name=description content="One leader.">
            <meta property="og:image" content="/raft.png">"#;
        let (site, asked) = site(&[
            ("/old?q=1", to("/raft")),
            ("/raft", answer("text/html; charset=utf-8", html)),
            ("/raft.png", answer("image/png", PNG)),
        ]);

        let page = asks(&site, "/old?q=1#part").unwrap();

        assert_eq!(page.title.as_deref(), Some("Raft"));
        assert_eq!(page.summary.as_deref(), Some("One leader."));
        assert_eq!(page.picture.as_deref(), Some(PNG));
        let asked = asked.lock().unwrap().join("\n").to_lowercase();
        assert_eq!(asked.matches("get ").count(), 3, "{asked}");
        assert_eq!(
            asked
                .matches("user-agent: mozilla/5.0 (compatible; strander)")
                .count(),
            3
        );
        for never in ["cookie", "referer", "accept-language", "#part"] {
            assert!(!asked.contains(never), "{asked}");
        }
    }

    #[test]
    fn should_show_a_page_without_a_picture_that_is_none() {
        let page = br#"<title>Raft</title><meta property="og:image" content="/raft.png">"#;
        let large = [PNG, &vec![0; 2_000_000]].concat();
        for picture in [b"<svg/>".to_vec(), large, Vec::new()] {
            let (site, _) = site(&[
                ("/", answer("text/html", page)),
                ("/raft.png", answer("image/png", &picture)),
            ]);
            let page = asks(&site, "/").unwrap();
            assert_eq!((page.title.as_deref(), page.picture), (Some("Raft"), None));
        }
    }

    #[test]
    fn should_say_why_there_is_no_preview() {
        let (site, _) = site(&[
            ("/private", to("/login?back=/private")),
            (
                "/login?back=/private",
                answer("text/html", b"<title>Sign in</title>"),
            ),
            ("/blank", answer("text/html", b"<p>Nothing</p>")),
            ("/a.pdf", answer("application/pdf", b"%PDF")),
            ("/round", to("/round")),
            ("/file", to("file:///etc/passwd")),
        ]);
        for (way, why) in [
            ("/private", WebError::NoPreview),
            ("/gone", WebError::NoPreview),
            ("/blank", WebError::NoPreview),
            ("/a.pdf", WebError::NoPage),
            ("/round", WebError::NoPreview),
        ] {
            assert_eq!(asks(&site, way), Err(why), "{way}");
        }
        assert!(asks(&site, "/file").is_err());
        assert_eq!(asks("http://127.0.0.1:1", "/"), Err(WebError::Unreachable));
    }

    #[test]
    fn should_never_ask_the_own_network() {
        let (site, asked) = site(&[("/", answer("text/html", b"<title>Router</title>"))]);

        for site in [site.clone(), site.replace("127.0.0.1", "localhost")] {
            let address = WebAddress::parse(&site).unwrap();
            assert_eq!(ask(&address, is_public), Err(WebError::NotPublic));
        }

        assert!(asked.lock().unwrap().is_empty());
    }

    #[test]
    fn should_never_follow_a_site_into_the_own_network() {
        let (router, asked) = site(&[("/", answer("text/html", b"<title>Router</title>"))]);
        let router = router.replace("127.0.0.1", "127.0.0.2");
        let html = format!(r#"<title>Raft</title><meta property="og:image" content="{router}/">"#);
        let (site, _) = site(&[
            ("/", to(&router)),
            ("/page", answer("text/html", html.as_bytes())),
        ]);
        let only_the_site = |address: IpAddr| address.to_string() == "127.0.0.1";
        let ask = |way: &str| {
            ask(
                &WebAddress::parse(&format!("{site}{way}")).unwrap(),
                only_the_site,
            )
        };

        assert_eq!(ask("/"), Err(WebError::NotPublic));
        assert_eq!(ask("/page").unwrap().picture, None);
        assert!(asked.lock().unwrap().is_empty());
    }
}
