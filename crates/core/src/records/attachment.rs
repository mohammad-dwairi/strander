use std::path::Path;

use serde::Serialize;
use time::OffsetDateTime;
use ts_rs::TS;

use crate::values::{Id, Line};

/// A file that a person attached to a ticket. Strander has a copy of it, so the one that they chose can change or go.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Attachment {
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "string")]
    pub name: Line<255>,
    /// Whether an app can be given it to open. Any other one can only be saved.
    pub can_open: bool,
    /// In bytes.
    pub size: u32,
    #[ts(type = "string")]
    pub author_id: Id,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
}

/// The name of the file at `path`, as a line of text: without signs that nobody sees and that turn the direction of a text,
/// so that a program cannot be named as if it were a picture.
pub fn attachment_name(path: &Path) -> Option<Line<255>> {
    let turns = |sign: &char| matches!(sign, '\u{200e}' | '\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}');
    let name: String = (path.file_name()?.to_string_lossy().chars())
        .filter(|sign| !turns(sign))
        .map(|sign| if sign.is_control() { ' ' } else { sign })
        .collect();
    // A name of the disk is no longer than this in all but a few systems.
    let cut: String = name
        .chars()
        .scan(0, |length, sign| {
            *length += sign.len_utf16();
            (*length <= 255).then_some(sign)
        })
        .collect();
    Line::parse(&cut).ok()
}

/// The kinds of files that an app only shows. Everything else can only be saved: a program, a script, an installer, a page
/// or a drawing that a browser would run, a document with macros, and whatever nobody thought of here.
const OPENED: &[&str] = &[
    "pdf", // Pictures.
    "png", "jpg", "jpeg", "gif", "webp", "heic", "heif", "tif", "tiff", "bmp", "avif",
    // Texts and tables.
    "txt", "md", "markdown", "log", "csv", "tsv", "json", "rtf", "docx", "xlsx", "pptx", "odt",
    "ods", "odp", "pages", "numbers", "key", // Sound and film.
    "mp3", "m4a", "wav", "aac", "flac", "mp4", "m4v", "mov",
];

/// Whether an app can be given the file of this name to open.
pub(super) fn can_open(name: &Line<255>) -> bool {
    (name.as_str().rsplit_once('.'))
        .is_some_and(|(_, kind)| OPENED.contains(&kind.to_ascii_lowercase().as_str()))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn name(name: &str) -> Option<String> {
        attachment_name(&Path::new("/tmp").join(name)).map(|name| name.as_str().to_owned())
    }

    #[test]
    fn should_take_the_name_of_a_file_without_what_nobody_sees() {
        assert_eq!(
            name("Beleg für Mai 🎉.pdf").unwrap(),
            "Beleg für Mai 🎉.pdf"
        );
        assert_eq!(name("photo\u{202e}gnp.app").unwrap(), "photognp.app");
        assert_eq!(name("two\nlines.txt").unwrap(), "two lines.txt");
        assert_eq!(name(&"🎉".repeat(200)).unwrap(), "🎉".repeat(127));
        assert_eq!(name("\u{202e}"), None);
        assert_eq!(attachment_name(Path::new("/")), None);
    }

    #[test]
    fn should_open_only_what_an_app_shows() {
        for name in ["Offer.PDF", "a.b.png", "notes.md", "table.xlsx"] {
            assert!(can_open(&Line::parse(name).unwrap()), "{name}");
        }
        for name in [
            "Install.app",
            "run.command",
            "run.sh",
            "setup.pkg",
            "disk.dmg",
            "tool",
            "page.html",
            "drawing.svg",
            "table.xlsm",
            "site.webloc",
            "a.terminal",
            "a.zip",
            "offer.pdf.exe",
            "pdf",
            "it.scpt",
            "x.jar",
            "me.mobileconfig",
        ] {
            assert!(!can_open(&Line::parse(name).unwrap()), "{name}");
        }
    }
}
