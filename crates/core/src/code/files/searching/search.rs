//! Finds the files of a codebase by their names, and text in them.
//!
//! Every search reads the disk anew, so nothing is kept that could be old. It leaves out what the `.gitignore` files of
//! the codebase name, Git's own folder, and every link, so it stays within the codebase and reads no file twice. It starts
//! no program and reads no settings of the person or of Git.

use std::path::Path;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Mutex, PoisonError};
use std::thread;

use regex::{Regex, RegexBuilder, bytes};

use super::listing::all_files;
use super::names;
use super::{
    FoundFile, FoundFiles, FoundLine, FoundLines, MOST_FOUND_FILES, MOST_FOUND_LINES, Marked,
    Sought,
};
use crate::code::files::CodeError;
use crate::code::files::text;
use crate::foundation::values::Way;

/// How much is shown of a line, and of what is before the text that was found in it, in characters.
const SHOWN: usize = 240;
const SHOWN_BEFORE: usize = 60;

/// How many files are opened at once, at most. macOS opens them one after another inside, so more threads only wait for
/// each other: on a Mac with 14 cores, 106,000 files took 0.9 seconds with 4 threads and 5.9 with 14.
const MOST_THREADS: usize = 4;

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
        let bytes = text::listed_bytes(&root.join(way.as_str())).ok()?;
        if !self.raw.is_match(&bytes) {
            return None;
        }
        // The same text as in the editor, so that the numbers of the lines are the same too.
        let text = text::plain_text(bytes).ok()?;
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
pub(super) fn marked(text: &str, from: usize, to: usize) -> Marked {
    let start = text[..from].encode_utf16().count();
    Marked(start, start + text[from..to].encode_utf16().count())
}

/// What `work` gives for each of `items`, in the order of these, with several at once. No more are begun once there are
/// `enough`, and what is left out is then always at the end.
pub(super) fn in_order<T: Sync, R: Send>(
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
