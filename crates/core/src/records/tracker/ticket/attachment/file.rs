use crate::foundation::values::Line;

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
