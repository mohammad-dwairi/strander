use std::path::Path;
use std::sync::LazyLock;

use regex::{Captures, Regex};

use super::secrets::Secrets;

/// What a masked value is replaced with.
const MASK: &str = "[masked]";

/// The rest of a cookie header's line, which holds every cookie after the first too.
static COOKIE_HEADER: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)\b((?:set-)?cookie\s*:\s*)[^\r\n]+").expect("the pattern is valid")
});

/// A value after a field whose name says it is secret, such as `password=…`, `"access_token": "…"` or
/// `Authorization: Bearer …`. A quoted value is matched to its closing quote, escapes included, and so is a value
/// quoted with `\"` inside a JSON text written as a string.
static SECRET_FIELD: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(concat!(
        r"(?i)([\w-]*(?:password|passwd|secret|token|authorization|cookie|api[_-]?key|verifier|credential",
        r"|private[_-]?key|nonce)[\w-]*)",
        r#"((?:\\?["'])?\s*[:=]\s*)"#,
        r#"(\\"(?:[^\\]|\\[^"])*\\"|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'"#,
        r#"|(?:\\?["'])?(?:bearer\s+|basic\s+)?[^\s"',;&)}\[\]\\]+)"#,
    ))
    .expect("the pattern is valid")
});

/// The shapes of common tokens, each with what replaces it. A UUID or a commit hash matches none of them.
static TOKEN_SHAPES: LazyLock<[(Regex, &str); 4]> = LazyLock::new(|| {
    let regex = |pattern: &str| Regex::new(pattern).expect("the pattern is valid");
    [
        (
            regex(r"(?i)\b(bearer)\s+[A-Za-z0-9._~+/-]{8,}=*"),
            "${1} [masked]",
        ),
        // A signed or encrypted JSON Web Token: its header is base64url JSON from `{"`, so it starts with `eyJ`.
        (
            regex(r"eyJ[A-Za-z0-9_-]{10,}(?:\.[A-Za-z0-9_-]*){2,4}"),
            MASK,
        ),
        // Access keys with a known prefix: GitHub, Slack, `sk-` API keys and AWS key ids.
        (
            regex(
                r"\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,}|xox[abposr]-[A-Za-z0-9-]{10,}|sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16})",
            ),
            MASK,
        ),
        // Credentials written into an address, such as `https://user:token@host`.
        (
            regex(r"(?i)\b([a-z][a-z0-9+.-]*://)[^\s/@]+@"),
            "${1}[masked]@",
        ),
    ]
});

/// Masks secrets in a text before it is written to the log: registered values, values of fields named as secret, and
/// common token shapes. It also writes the home folder as `~`. It is a net under the rule that code never logs a
/// secret or a person's text, not a guarantee: a secret in another encoding or of an unknown shape passes it.
#[derive(Debug, Clone)]
pub struct Masker {
    home: Option<Regex>,
    secrets: Secrets,
}

impl Masker {
    /// A masker for the person's `home` folder and the values in `secrets`. A home that is the root, or that is not
    /// Unicode, is left as it is.
    pub fn new(home: Option<&Path>, secrets: Secrets) -> Self {
        let home = home
            .and_then(Path::to_str)
            .map(|home| home.trim_end_matches('/'))
            .filter(|home| !home.is_empty())
            .map(|home| {
                // Case-insensitive, as macOS folders are; `~.` only at the end of a sentence, not of a name.
                let after = r"(/|$|[^\w.-]|\.(?:$|[^\w-]))";
                Regex::new(&format!(r"(?i){}{after}", regex::escape(home)))
                    .expect("an escaped path is a valid pattern")
            });
        Self { home, secrets }
    }

    /// Returns `text` with every secret masked and the home folder written as `~`.
    pub fn mask(&self, text: &str) -> String {
        let mut text = self.secrets.mask(text, MASK);
        text = COOKIE_HEADER
            .replace_all(&text, format!("${{1}}{MASK}"))
            .into_owned();
        text = SECRET_FIELD
            .replace_all(&text, |field: &Captures| {
                let value = &field[3];
                let quote = ["\\\"", "\"", "'"]
                    .into_iter()
                    .find(|quote| value.starts_with(quote))
                    .unwrap_or_default();
                let closed = value.len() > quote.len() && value.ends_with(quote);
                let close = if closed { quote } else { "" };
                format!("{}{}{quote}{MASK}{close}", &field[1], &field[2])
            })
            .into_owned();
        for (shape, replacement) in TOKEN_SHAPES.iter() {
            text = shape.replace_all(&text, *replacement).into_owned();
        }
        if let Some(home) = &self.home {
            text = home.replace_all(&text, "~${1}").into_owned();
        }
        text
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn masker() -> Masker {
        Masker::new(Some(Path::new("/Users/someone")), Secrets::default())
    }

    #[test]
    fn should_mask_a_registered_value() {
        let secrets = Secrets::default();
        let masker = Masker::new(None, secrets.clone());
        secrets.register("q8Zr-kept-in-memory");

        let masked = masker.mask("the state q8Zr-kept-in-memory did not match");

        assert_eq!(masked, "the state [masked] did not match");
    }

    #[test]
    fn should_mask_the_value_of_a_field_named_as_secret() {
        let cases = [
            ("password=hunter2&user=a", "password=[masked]&user=a"),
            (
                r#"{"refresh_token": "r-123", "id": 4}"#,
                r#"{"refresh_token": "[masked]", "id": 4}"#,
            ),
            (
                r#"Tokens { access_token: "a-1" }"#,
                r#"Tokens { access_token: "[masked]" }"#,
            ),
            (
                "Authorization: Basic dXNlcjpwYXNz",
                "Authorization: [masked]",
            ),
            ("code_verifier='abc'", "code_verifier='[masked]'"),
            ("API-KEY = k1", "API-KEY = [masked]"),
            (
                r#"Login { user: "a", password: "two words" }"#,
                r#"Login { user: "a", password: "[masked]" }"#,
            ),
            (
                r#"password = "correct horse battery staple""#,
                r#"password = "[masked]""#,
            ),
            (
                r#"{"password": "ab\"cd-rest"}"#,
                r#"{"password": "[masked]"}"#,
            ),
            (
                r#"body: "{\"password\": \"hunter2\", \"user\": \"a\"}""#,
                r#"body: "{\"password\": \"[masked]\", \"user\": \"a\"}""#,
            ),
            (r#"token="cut-short"#, r#"token="[masked]"#),
            (r#"{\"token\": \"cut-short"#, r#"{\"token\": \"[masked]"#),
            (
                "Cookie: theme=dark; sid=s3ss10n-value\nnext line",
                "Cookie: [masked]\nnext line",
            ),
        ];
        for (text, expected) in cases {
            assert_eq!(masker().mask(text), expected, "{text}");
        }
    }

    #[test]
    fn should_mask_common_token_shapes() {
        let cases = [
            (
                "sent Bearer abc.DEF-123_xyz~+/= upstream",
                "sent Bearer [masked] upstream",
            ),
            (
                "got eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl back",
                "got [masked] back",
            ),
            (
                "x_eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl",
                "x_[masked]",
            ),
            (
                "ghp_0123456789abcdefghijklmnopqrstuvwxyz and sk-proj-0123456789abcdefghij",
                "[masked] and [masked]",
            ),
            (
                "fetch https://person:t0ken@example.com/repo.git",
                "fetch https://[masked]@example.com/repo.git",
            ),
        ];
        for (text, expected) in cases {
            assert_eq!(masker().mask(text), expected, "{text}");
        }
    }

    #[test]
    fn should_keep_ids_hashes_and_plain_words() {
        let text = "work item 0190f5a2-7c4e-7b1a-9d3e-2f6a8b4c1d0e at commit \
                    3f786850e387550fdab836ed7e6dc881de23001b: the bearer token expired in eyJabc.json.bak";

        assert_eq!(masker().mask(text), text);
    }

    #[test]
    fn should_write_the_home_folder_as_a_tilde() {
        let cases = [
            (
                "read /Users/someone/Strander/a.json",
                "read ~/Strander/a.json",
            ),
            ("home is /Users/someone.", "home is ~."),
            ("home is /Users/someone", "home is ~"),
            ("read /users/SOMEONE/a", "read ~/a"),
            ("old /Users/someone.old/a", "old /Users/someone.old/a"),
            ("other /Users/someone-else/a", "other /Users/someone-else/a"),
            ("other /Users/someones/a", "other /Users/someones/a"),
        ];
        for (text, expected) in cases {
            assert_eq!(masker().mask(text), expected, "{text}");
        }
    }

    #[test]
    fn should_leave_paths_alone_when_the_home_is_the_root() {
        let masker = Masker::new(Some(Path::new("/")), Secrets::default());

        assert_eq!(masker.mask("/Users/a"), "/Users/a");
    }
}
