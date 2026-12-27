//! Finds the files of a codebase by their names, and text in them.
//!
//! Every search reads the disk anew, so nothing is kept that could be old. It leaves out what the `.gitignore` files of
//! the codebase name, Git's own folder, and every link, so it stays within the codebase and reads no file twice. It starts
//! no program and reads no settings of the person or of Git.

mod names;

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex, PoisonError};
use std::thread;

use ignore::gitignore::{Gitignore, GitignoreBuilder};
use regex::{Regex, RegexBuilder, bytes};
use serde::de::Error;
use serde::{Deserialize, Deserializer, Serialize};
use ts_rs::TS;

use super::{CodeError, OF_FINDER, Way, file, is_of_git};

/// The most files that a search by name gives.
pub const MOST_FOUND_FILES: usize = 100;
/// The most lines that a search for a text gives.
pub const MOST_FOUND_LINES: usize = 200;
/// The most files that are looked through. The page says it as "500,000".
const MOST_FILES: usize = 500_000;
/// The longest text to look for, in characters.
const LONGEST: usize = 200;
/// How much is shown of a line, and of what is before the text that was found in it, in characters.
const SHOWN: usize = 240;
const SHOWN_BEFORE: usize = 60;
/// A larger file with what Git ignores is not read, because its rules would hold up every search.
const LARGEST_RULES: u64 = 256 * 1024;
/// How many files are opened at once, at most. macOS opens them one after another inside, so more threads only wait for
/// each other: on a Mac with 14 cores, 106,000 files took 0.9 seconds with 4 threads and 5.9 with 14.
const MOST_THREADS: usize = 4;

/// What a person looks for: a part of one line.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Sought(String);

impl<'de> Deserialize<'de> for Sought {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let text = String::deserialize(deserializer)?;
        if text.trim().is_empty() {
            return Err(D::Error::custom("there is nothing to look for"));
        }
        if text.chars().count() > LONGEST {
            return Err(D::Error::custom("a text to look for is too long"));
        }
        if text.contains(['\n', '\r', '\0']) {
            return Err(D::Error::custom("a text to look for is in one line"));
        }
        Ok(Self(text))
    }
}

/// A part of a text, from one place to before another, as the page counts them: in units of UTF-16.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct Marked(pub usize, pub usize);

/// The files whose names fit, the best ones first.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FoundFiles {
    pub files: Vec<FoundFile>,
    /// Whether there can be more.
    pub is_cut: bool,
}

#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct FoundFile {
    #[ts(type = "string")]
    pub path: Way,
    /// What fits, in the path.
    pub marks: Vec<Marked>,
}

/// The lines that have a text in them, by their files and in the order of these.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FoundLines {
    pub lines: Vec<FoundLine>,
    /// Whether there can be more.
    pub is_cut: bool,
}

#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct FoundLine {
    #[ts(type = "string")]
    pub path: Way,
    /// The number of the line, from 1.
    pub line: usize,
    /// Where the text is in the line, the first time.
    pub at: Marked,
    /// The line without the blanks at its start, or the part of a long one around the text.
    pub text: String,
    /// Where the text is in `text`, each time.
    pub marks: Vec<Marked>,
}

pub(super) fn files(root: &Path, Sought(sought): &Sought) -> FoundFiles {
    let sought = names::Sought::new(sought);
    let (ways, was_cut) = all_files(root);
    let mut found: Vec<_> = (ways.into_iter())
        .filter_map(|way| {
            let found = sought.find_in(way.as_str())?;
            Some((found.rank, way, found.marks))
        })
        .collect();
    let is_cut = was_cut || found.len() > MOST_FOUND_FILES;
    found.sort_by(|(a, a_way, _), (b, b_way, _)| (a, a_way.as_str()).cmp(&(b, b_way.as_str())));
    found.truncate(MOST_FOUND_FILES);
    FoundFiles {
        files: (found.into_iter())
            .map(|(_, path, marks)| FoundFile { path, marks })
            .collect(),
        is_cut,
    }
}

pub(super) fn lines(root: &Path, sought: &Sought) -> Result<FoundLines, CodeError> {
    let pattern = Pattern::new(sought)?;
    let (ways, was_cut) = all_files(root);
    // One more than are given, to know whether there are more.
    let mut lines = in_order(&ways, MOST_FOUND_LINES + 1, |way| {
        pattern.lines_of(root, way).unwrap_or_default()
    });
    let is_cut = was_cut || lines.len() > MOST_FOUND_LINES;
    lines.truncate(MOST_FOUND_LINES);
    Ok(FoundLines { lines, is_cut })
}

/// A text to look for, without telling capitals apart.
struct Pattern {
    /// For a file as it is on the disk, most of which have no such text.
    raw: bytes::Regex,
    text: Regex,
}

impl Pattern {
    fn new(Sought(sought): &Sought) -> Result<Self, CodeError> {
        let pattern = regex::escape(sought);
        let refused = |_| CodeError::System("A text cannot be looked for.".to_owned());
        Ok(Self {
            raw: (bytes::RegexBuilder::new(&pattern).case_insensitive(true))
                .build()
                .map_err(refused)?,
            text: (RegexBuilder::new(&pattern).case_insensitive(true))
                .build()
                .map_err(refused)?,
        })
    }

    /// The lines of a file that have the text, or nothing when the file is no text or cannot be read.
    fn lines_of(&self, root: &Path, way: &Way) -> Option<Vec<FoundLine>> {
        let bytes = file::listed_bytes(&root.join(way.as_str())).ok()?;
        if !self.raw.is_match(&bytes) {
            return None;
        }
        // The same text as in the editor, so that the numbers of the lines are the same too.
        let text = file::plain_text(bytes).ok()?;
        let lines = text.split('\n').enumerate().filter_map(|(index, line)| {
            let first = self.text.find(line)?;
            let (text, marks) = self.shown(line, first.start());
            Some(FoundLine {
                path: way.clone(),
                line: index + 1,
                at: marked(line, first.start(), first.end()),
                text,
                marks,
            })
        });
        Some(lines.take(MOST_FOUND_LINES + 1).collect())
    }

    /// What is shown of a line in which the text is at `first`, and where the text is in that.
    fn shown(&self, line: &str, first: usize) -> (String, Vec<Marked>) {
        let blank = line.len() - line.trim_start().len();
        let before = (line[..first].char_indices().rev())
            .nth(SHOWN_BEFORE - 1)
            .map_or(0, |(at, _)| at);
        // What a person looks for can start with blanks itself.
        let start = before.max(blank.min(first));
        let rest = &line[start..];
        let end = (rest.char_indices().nth(SHOWN)).map_or(rest.len(), |(at, _)| at);
        let part = &rest[..end];
        let lead = if start > blank { "…" } else { "" };
        let tail = if end < rest.len() { "…" } else { "" };
        let shown = format!("{lead}{part}{tail}");
        let marks = (self.text.find_iter(part))
            .map(|found| marked(&shown, lead.len() + found.start(), lead.len() + found.end()))
            .collect();
        (shown, marks)
    }
}

/// The part of `text` between two of its bytes, as the page counts.
fn marked(text: &str, from: usize, to: usize) -> Marked {
    let start = text[..from].encode_utf16().count();
    Marked(start, start + text[from..to].encode_utf16().count())
}

/// What the `.gitignore` files of a folder and of those above it say.
struct Rules {
    own: Gitignore,
    above: Option<Arc<Rules>>,
}

impl Rules {
    /// Whether a file or a folder is ignored. The rules nearest to it count first.
    fn ignore(&self, path: &Path, is_folder: bool) -> bool {
        let found = self.own.matched(path, is_folder);
        if found.is_none() {
            (self.above.as_ref()).is_some_and(|above| above.ignore(path, is_folder))
        } else {
            found.is_ignore()
        }
    }
}

struct Folder {
    path: PathBuf,
    /// Its way with a slash at the end, or nothing for the codebase itself.
    way: String,
    rules: Option<Arc<Rules>>,
}

enum Entry {
    File(Way),
    Folder(Folder),
}

/// The ways of every file that is looked through, in their order, and whether there are more.
fn all_files(root: &Path) -> (Vec<Way>, bool) {
    let mut files = Vec::new();
    let mut level = vec![Folder {
        path: root.to_owned(),
        way: String::new(),
        rules: None,
    }];
    while !level.is_empty() && files.len() <= MOST_FILES {
        let mut next = Vec::new();
        for entry in in_order(&level, MOST_FILES + 1 - files.len(), entries) {
            match entry {
                Entry::File(way) => files.push(way),
                Entry::Folder(folder) => next.push(folder),
            }
        }
        level = next;
    }
    let is_cut = files.len() > MOST_FILES;
    files.truncate(MOST_FILES);
    files.sort_by(|a, b| a.as_str().cmp(b.as_str()));
    (files, is_cut)
}

/// What is looked through in a folder. One that cannot be read has nothing.
fn entries(folder: &Folder) -> Vec<Entry> {
    let Ok(read) = folder.path.read_dir() else {
        return Vec::new();
    };
    let found: Vec<_> = (read.flatten())
        .filter_map(|entry| {
            let kind = entry.file_type().ok()?;
            let name = entry.file_name().into_string().ok()?;
            // A link leads to what is found where it is, or out of the codebase. A pipe or a device is no text.
            let is_wanted = (kind.is_file() || kind.is_dir()) && !is_of_git(&name);
            (is_wanted && name != OF_FINDER).then_some((name, kind.is_dir()))
        })
        .collect();
    let has_rules = (found.iter()).any(|(name, is_folder)| name == ".gitignore" && !is_folder);
    let rules = if has_rules {
        rules_in(folder).map(Arc::new)
    } else {
        None
    };
    let rules = rules.or_else(|| folder.rules.clone());
    (found.into_iter())
        .filter_map(|(name, is_folder)| {
            let path = folder.path.join(&name);
            if (rules.as_ref()).is_some_and(|rules| rules.ignore(&path, is_folder)) {
                return None;
            }
            let way = format!("{}{name}", folder.way);
            Some(if is_folder {
                Entry::Folder(Folder {
                    path,
                    way: way + "/",
                    rules: rules.clone(),
                })
            } else {
                // One that the page could not name is not found either.
                Entry::File(Way::parse(&way).ok()?)
            })
        })
        .collect()
}

fn rules_in(folder: &Folder) -> Option<Rules> {
    let path = folder.path.join(".gitignore");
    if fs::symlink_metadata(&path).ok()?.len() > LARGEST_RULES {
        return None;
    }
    let bytes = file::listed_bytes(&path).ok()?;
    let mut own = GitignoreBuilder::new(&folder.path);
    // As Git does on the disk of a Mac.
    own.case_insensitive(cfg!(target_os = "macos")).ok()?;
    for line in String::from_utf8_lossy(&bytes).lines() {
        // Git skips a rule that it does not understand too.
        let _ = own.add_line(None, line);
    }
    Some(Rules {
        own: own.build().ok()?,
        above: folder.rules.clone(),
    })
}

/// What `work` gives for each of `items`, in the order of these, with several at once. No more are begun once there are
/// `enough`, and what is left out is then always at the end.
fn in_order<T: Sync, R: Send>(
    items: &[T],
    enough: usize,
    work: impl Fn(&T) -> Vec<R> + Sync,
) -> Vec<R> {
    let next = AtomicUsize::new(0);
    let count = AtomicUsize::new(0);
    let found = Mutex::new(Vec::new());
    let run = || {
        while count.load(Ordering::Relaxed) < enough {
            let index = next.fetch_add(1, Ordering::Relaxed);
            let Some(item) = items.get(index) else {
                break;
            };
            let results = work(item);
            if results.is_empty() {
                continue;
            }
            count.fetch_add(results.len(), Ordering::Relaxed);
            let mut found = found.lock().unwrap_or_else(PoisonError::into_inner);
            found.push((index, results));
        }
    };
    let cores = thread::available_parallelism().map_or(1, usize::from);
    let threads = cores.min(MOST_THREADS);
    thread::scope(|scope| {
        for _ in 1..threads.min(items.len()) {
            scope.spawn(run);
        }
        run();
    });
    let mut found = found.into_inner().unwrap_or_else(PoisonError::into_inner);
    found.sort_unstable_by_key(|(index, _)| *index);
    found.into_iter().flat_map(|(_, results)| results).collect()
}
