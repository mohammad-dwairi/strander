use std::fs;
use std::hash::{DefaultHasher, Hasher};
use std::io::{Read, Write};
use std::path::Path;

use atomic_write_file::AtomicWriteFile;
use serde::de::Error;
use serde::{Deserialize, Deserializer, Serialize};

use super::{CodeFile, LARGEST_FILE};
use crate::code::files::CodeError;

/// The mark that some programs write at the start of a text.
const MARK: &str = "\u{feff}";

/// Tells one state of a file from another. Nobody keeps it past the end of the app.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Stamp(String);

impl Stamp {
    fn of(bytes: &[u8]) -> Self {
        let mut hasher = DefaultHasher::new();
        hasher.write(bytes);
        Self(format!("{:016x}-{}", hasher.finish(), bytes.len()))
    }
}

impl<'de> Deserialize<'de> for Stamp {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let text = String::deserialize(deserializer)?;
        if text.len() > 64 {
            return Err(D::Error::custom("a stamp is too long"));
        }
        Ok(Self(text))
    }
}

/// What a file is to hold from now on, with `\n` as its line end.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FileText(String);

impl<'de> Deserialize<'de> for FileText {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let text = String::deserialize(deserializer)?;
        if text.len() as u64 > LARGEST_FILE {
            return Err(D::Error::custom("a text is too long for a file"));
        }
        if text.contains(['\r', '\0']) {
            return Err(D::Error::custom(
                "a text holds a sign that Strander does not write",
            ));
        }
        Ok(Self(text))
    }
}

/// How the lines of a text end.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum LineEnd {
    /// `\n`, and also of a text of one line.
    Unix,
    /// `\r\n`
    Windows,
    /// More than one kind, or one that is not used any more.
    Mixed,
}

pub(super) fn read(path: &Path) -> Result<CodeFile, CodeError> {
    let (bytes, is_locked) = bytes(path)?;
    let stamp = Stamp::of(&bytes);
    let (text, end) = body_of(&text(bytes)?);
    Ok(CodeFile {
        text,
        stamp,
        can_write: !is_locked && end != LineEnd::Mixed,
    })
}

/// The text that a file with `bytes` has, with `\n` as its line end.
pub(in crate::code) fn plain_text(bytes: Vec<u8>) -> Result<String, CodeError> {
    Ok(body_of(&text(bytes)?).0)
}

/// The text without the mark at its start, with `\n` as its line end, and the one that it has.
fn body_of(text: &str) -> (String, LineEnd) {
    let body = text.strip_prefix(MARK).unwrap_or(text);
    let end = line_end(body);
    let body = match end {
        LineEnd::Unix => body.to_owned(),
        LineEnd::Windows | LineEnd::Mixed => body.replace("\r\n", "\n").replace('\r', "\n"),
    };
    (body, end)
}

pub(super) fn write(
    path: &Path,
    known: &Stamp,
    FileText(new): &FileText,
) -> Result<Stamp, CodeError> {
    let (bytes, is_locked) = bytes(path)?;
    if Stamp::of(&bytes) != *known {
        return Err(CodeError::Changed);
    }
    let before = text(bytes)?;
    let body = before.strip_prefix(MARK).unwrap_or(&before);
    let new = match line_end(body) {
        LineEnd::Unix => new.clone(),
        LineEnd::Windows => new.replace('\n', "\r\n"),
        LineEnd::Mixed => return Err(CodeError::ReadOnly),
    };
    if is_locked {
        return Err(CodeError::ReadOnly);
    }
    let mark = if body.len() < before.len() { MARK } else { "" };
    let new = format!("{mark}{new}");
    if new.len() as u64 > LARGEST_FILE {
        return Err(CodeError::TooLarge);
    }
    if new != before {
        // It takes the place of the file at once, with the rights that the file has.
        let mut file = AtomicWriteFile::open(path)?;
        file.write_all(new.as_bytes())?;
        file.commit()?;
    }
    Ok(Stamp::of(new.as_bytes()))
}

/// What the file holds, and whether the system keeps it from being written.
fn bytes(path: &Path) -> Result<(Vec<u8>, bool), CodeError> {
    // Asked before it is opened: to open a pipe waits for whoever writes into it.
    let metadata = fs::metadata(path)?;
    if !metadata.is_file() {
        return Err(CodeError::NoText);
    }
    let bytes = all_of(&fs::File::open(path)?, metadata.len())?;
    Ok((bytes, metadata.permissions().readonly()))
}

/// The bytes of a file that its folder just listed as one. A search opens thousands, so this asks the system for as little
/// as it can.
pub(in crate::code::files) fn listed_bytes(path: &Path) -> Result<Vec<u8>, CodeError> {
    let file = fs::File::open(path)?;
    let size = file.metadata()?.len();
    all_of(&file, size)
}

/// All that a file holds, which had `size` bytes a moment ago.
fn all_of(file: &fs::File, size: u64) -> Result<Vec<u8>, CodeError> {
    if size > LARGEST_FILE {
        return Err(CodeError::TooLarge);
    }
    // With room for all of it, one call reads it and another one finds its end.
    let mut bytes = Vec::with_capacity(usize::try_from(size).unwrap_or_default() + 1);
    // It can grow while it is read.
    let count = file.take(LARGEST_FILE + 1).read_to_end(&mut bytes)?;
    if count as u64 > LARGEST_FILE {
        return Err(CodeError::TooLarge);
    }
    Ok(bytes)
}

fn text(bytes: Vec<u8>) -> Result<String, CodeError> {
    String::from_utf8(bytes)
        .ok()
        .filter(|text| !text.contains('\0'))
        .ok_or(CodeError::NoText)
}

fn line_end(text: &str) -> LineEnd {
    let count = |end: &str| text.matches(end).count();
    match (count("\n"), count("\r"), count("\r\n")) {
        (_, 0, _) => LineEnd::Unix,
        (all, returns, both) if all == both && returns == both => LineEnd::Windows,
        _ => LineEnd::Mixed,
    }
}
