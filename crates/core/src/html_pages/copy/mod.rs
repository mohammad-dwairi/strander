//! A copy of a document for others, as a page in one file.

use std::sync::LazyLock;

use regex::{Captures, Regex};

use super::look::{CODE, Look, file};
use super::seal::{SAVED_POLICY, escaped, harmless, whole};
use crate::foundation::values::turns_direction;

/// Such a file to keep or to send to somebody, in the light theme, as on paper. It has its own policy in it.
#[must_use]
pub fn saved(title: &str, html: &str, project: Option<&str>) -> String {
    saved_with(title, &harmless(html), project, "")
}

/// The frame of a page in what the window drew of a document.
static FRAME: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new("(?s)<iframe [^>]*?src=\"page://localhost/([^/\"]+)/([^/\"]+)/([^/\"?]+)[^\"]*\"[^>]*></iframe>")
        .expect("the pattern is valid")
});

/// The pages of HTML that stand in a copy, each by its workspace, its project or "-", and its id.
#[must_use]
pub fn pages_in(drawn: &str) -> Vec<[String; 3]> {
    (FRAME.captures_iter(drawn))
        .map(|found| [1, 2, 3].map(|at| found[at].to_owned()))
        .collect()
}

/// The file of a document: `drawn` is what the window drew of it and `style` the rules for that. Each page of HTML in it
/// is put into its frame, by what `read` gives for its id, so that the file has everything in it.
#[must_use]
pub fn document(
    title: &str,
    drawn: &str,
    style: &str,
    project: Option<&str>,
    read: impl Fn(&str) -> Option<String>,
) -> String {
    let look = on_paper(project);
    let drawn = harmless(drawn);
    let drawn = FRAME.replace_all(&drawn, |found: &Captures<'_>| {
        let page = read(&found[3]).map_or_else(String::new, |html| escaped(&whole(&html, look)));
        format!(
            "<iframe sandbox=\"\" style=\"display:block;width:100%;height:100%;border:0\" srcdoc=\"{page}\"></iframe>"
        )
    });
    // No rule has this sign in it, and with it one could end the styles.
    let style = format!("{CODE}{}", style.replace('<', ""));
    saved_with(title, &drawn, project, &style)
}

/// A copy is read anywhere, and printed.
fn on_paper(project: Option<&str>) -> Look<'_> {
    Look {
        is_light: true,
        project,
    }
}

fn saved_with(title: &str, html: &str, project: Option<&str>, style: &str) -> String {
    let head = format!(
        "<meta http-equiv=\"Content-Security-Policy\" content=\"{SAVED_POLICY}\">\n<title>{}</title>\n<style>\n:where(body){{margin:0 auto}}\n{style}</style>\n",
        escaped(title)
    );
    let look = on_paper(project);
    file(html, look, &head)
}

/// A name for the file of something that a person gave a name, with what every disk takes, such as `Load test.html`.
#[must_use]
pub fn file_name(title: &str, ending: &str) -> String {
    let name: String = (title.chars())
        .map(|sign| match sign {
            '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '-',
            sign if sign.is_control() => ' ',
            sign => sign,
        })
        .filter(|sign| !turns_direction(*sign))
        .take(100)
        .collect();
    let name = name.trim().trim_start_matches('.').trim();
    let name = if name.is_empty() { "Copy" } else { name };
    format!("{name}.{ending}")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_keep_a_document_with_everything_that_is_in_it() {
        let frame = "<iframe title=\"P\" src=\"page://localhost/w1/-/p1?theme=light&amp;revision=1\" class=\"f\"></iframe>";
        let drawn = format!("<h1>A</h1>{frame}<link href=x>");
        assert_eq!(pages_in(&drawn), [["w1", "-", "p1"].map(str::to_owned)]);

        let file = document(
            "A \"B\" </title>",
            &drawn,
            ".f { color: red }</style><script>",
            Some("teal"),
            |id| (id == "p1").then(|| "<p>Price \"4\"</p>".to_owned()),
        );

        assert!(file.contains("data-theme=\"light\" data-project=\"teal\""));
        assert!(file.contains("<title>A &quot;B&quot; &lt;/title&gt;</title>"));
        assert!(
            file.contains("http-equiv=\"Content-Security-Policy\" content=\"default-src 'none';")
        );
        assert!(file.contains("srcdoc=\"&lt;!doctype html&gt;"));
        assert!(file.contains("&lt;p&gt;Price &quot;4&quot;&lt;/p&gt;"));
        assert!(!file.contains("page://") && !file.contains("<script") && file.contains("<x-link"));
        assert!(file.contains("--code-keyword"));
    }

    #[test]
    fn should_name_a_file_so_that_every_disk_takes_it() {
        assert_eq!(file_name("Load test 🎉", "html"), "Load test 🎉.html");
        assert_eq!(file_name("../a/b: c\n", "md"), "-a-b- c.md");
        assert_eq!(file_name(" .. ", "md"), "Copy.md");
    }
}
