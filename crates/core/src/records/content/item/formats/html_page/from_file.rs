use std::fs;
use std::fs::File;
use std::io::Read;
use std::path::{Path, PathBuf};

use super::Page;
use crate::foundation::local_files::name_of;
use crate::foundation::values::{Line, Text};
use crate::records::RecordError;
use crate::records::Records;
use crate::records::content::item::ItemDetails;
use crate::records::content::item::formats::Content;

/// The most bytes that are read of a file: each sign that a page can have takes three at most.
const MOST_BYTES: u64 = 3 * Page::MOST as u64;

impl Records {
    /// What the file of HTML at `from` is as a page, to create it with [`Records::create_item`]. Nothing is kept of it yet.
    ///
    /// # Errors
    ///
    /// Fails when `from` is no file that can be read, no text in UTF-8, or longer than [`Page::MOST`].
    pub async fn read_page_file(&self, from: PathBuf) -> Result<ItemDetails, RecordError> {
        self.on_disk(move |_| page_in(&from)).await
    }
}

/// The page that the file of HTML at `from` is, under the name of the file without its ending. The file itself is not touched,
/// and the page knows nothing of it afterwards.
fn page_in(from: &Path) -> Result<ItemDetails, RecordError> {
    let unreadable = |_| RecordError::PageUnreadable;
    // A pipe would be waited for without end, so what it is comes before it is opened.
    if !fs::metadata(from).map_err(unreadable)?.is_file() {
        return Err(RecordError::PageUnreadable);
    }
    let mut bytes = vec![];
    // One more than there can be, because it can grow while it is read.
    File::open(from)
        .and_then(|file| file.take(MOST_BYTES + 1).read_to_end(&mut bytes))
        .map_err(unreadable)?;
    if bytes.len() as u64 > MOST_BYTES {
        return Err(RecordError::PageTooLarge);
    }
    let text = String::from_utf8(bytes).map_err(|_| RecordError::PageNoText)?;
    let html = (text.trim_start_matches('\u{feff}'))
        .replace("\r\n", "\n")
        // Both only part words in HTML, as a space does.
        .replace(['\r', '\u{c}'], "\n");
    if html.trim().is_empty() {
        return Err(RecordError::PageNoText);
    }
    if html.trim().encode_utf16().count() > Page::MOST {
        return Err(RecordError::PageTooLarge);
    }
    Ok(ItemDetails {
        title: title_of(from).ok_or(RecordError::PageUnreadable)?,
        content: Content::Page(Page {
            html: Text::parse(&html).map_err(|_| RecordError::PageNoText)?,
        }),
    })
}

fn title_of(file: &Path) -> Option<Line<120>> {
    let name = name_of(file)?;
    let name = name.as_str();
    let title = match name.rsplit_once('.') {
        Some((title, ending))
            if !title.trim().is_empty()
                && ["html", "htm", "shtml", "shtm"].contains(&&*ending.to_ascii_lowercase()) =>
        {
            title
        }
        _ => name,
    };
    let mut length = 0;
    let cut: String = title
        .trim()
        .chars()
        .take_while(|sign| {
            length += sign.len_utf16();
            length <= 120
        })
        .collect();
    Line::parse(&cut).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn page(name: &str, bytes: &[u8]) -> Result<(String, String), RecordError> {
        let folder = tempfile::tempdir().unwrap();
        let file = folder.path().join(name);
        fs::write(&file, bytes).unwrap();
        page_in(&file).map(|details| match details.content {
            Content::Page(page) => (
                details.title.as_str().to_owned(),
                page.html.as_str().to_owned(),
            ),
            other => panic!("{other:?}"),
        })
    }

    #[test]
    fn should_take_a_file_under_its_name() {
        let one = |title: &str, html: &str| Ok((title.to_owned(), html.to_owned()));

        assert_eq!(
            page("Price list.html", b"<p>4</p>\n"),
            one("Price list", "<p>4</p>")
        );
        assert_eq!(page("a.b.HTM", b"<p>"), one("a.b", "<p>"));
        // A Mac offers these for the same kind.
        assert_eq!(page("a.shtml", b"<p>"), one("a", "<p>"));
        assert_eq!(page(".html", b"<p>"), one(".html", "<p>"));
        assert_eq!(page("notes", b"<p>"), one("notes", "<p>"));
        assert_eq!(
            page("x\u{202e}y.html", "\u{feff}<p>\r\n\u{e9}\r</p>".as_bytes()),
            one("xy", "<p>\n\u{e9}\n</p>")
        );
        let long = format!("{}.html", "n".repeat(200));
        assert_eq!(page(&long, b"<p>").unwrap().0, "n".repeat(120));
    }

    #[test]
    fn should_refuse_what_is_no_page() {
        let full = "\u{20ac}".repeat(Page::MOST);
        assert!(page("a.html", full.as_bytes()).is_ok());
        let more = "a".repeat(Page::MOST + 1);
        for (bytes, error) in [
            (more.as_bytes(), RecordError::PageTooLarge),
            (&b"a".repeat(3 * Page::MOST + 1), RecordError::PageTooLarge),
            (b"<p>caf\xe9", RecordError::PageNoText),
            (b"\xff\xfe<\0p\0>\0", RecordError::PageNoText),
            (b"\0\x01", RecordError::PageNoText),
            (b" \n", RecordError::PageNoText),
        ] {
            assert_eq!(page("a.html", bytes), Err(error));
        }
        let folder = tempfile::tempdir().unwrap();
        for path in [folder.path(), &folder.path().join("gone.html")] {
            assert_eq!(page_in(path), Err(RecordError::PageUnreadable));
        }
    }
}
