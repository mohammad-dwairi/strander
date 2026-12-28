use std::path::Path;

use crate::foundation::values::{Line, turns_direction};

/// The name of the file at `path`, as a line of text: without signs that nobody sees and that turn the direction of a text,
/// so that a program cannot be named as if it were a picture.
pub fn name_of(path: &Path) -> Option<Line<255>> {
    let name: String = (path.file_name()?.to_string_lossy().chars())
        .filter(|sign| !turns_direction(*sign))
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

#[cfg(test)]
mod tests {
    use super::*;

    fn name(name: &str) -> Option<String> {
        name_of(&Path::new("/tmp").join(name)).map(|name| name.as_str().to_owned())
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
        assert_eq!(name_of(Path::new("/")), None);
    }
}
