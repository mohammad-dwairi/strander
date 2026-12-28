//! What a page says to a person, without its elements.

use std::borrow::Cow;
use std::sync::LazyLock;

use regex::{Captures, Regex};

/// The words that somebody reads in a page, for the search: without its elements, its styles and its code.
#[must_use]
pub fn words(html: &str) -> String {
    static UNSEEN: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(
            r"(?is)<!--.*?-->|<style\b.*?</style\s*>|<script\b.*?</script\s*>|<title\b.*?</title\s*>|</?[a-z!][^>]*>",
        )
        .expect("the pattern is valid")
    });
    static SIGN: LazyLock<Regex> =
        LazyLock::new(|| Regex::new("&(#?[a-zA-Z0-9]+);").expect("the pattern is valid"));
    let text = UNSEEN.replace_all(html, " ");
    let text = SIGN.replace_all(&text, |found: &Captures<'_>| -> Cow<'static, str> {
        match &found[1] {
            "amp" => "&".into(),
            "lt" => "<".into(),
            "gt" => ">".into(),
            "quot" => "\"".into(),
            "apos" | "#39" => "'".into(),
            "nbsp" => " ".into(),
            _ => found[0].to_owned().into(),
        }
    });
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_give_the_words_that_are_read() {
        let html = "<!doctype html><title>T</title><style>p { color: red }</style><!-- no --><h1>Fish &amp; chips</h1>\n<p class=\"a\">Cost  <b>4&nbsp;€</b> &euro; 1 < 2</p><script>let x</script>";

        assert_eq!(words(html), "Fish & chips Cost 4 € &euro; 1 < 2");
    }
}
