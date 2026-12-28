use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use ignore::gitignore::{Gitignore, GitignoreBuilder};

use super::search::in_order;
use crate::code::files::listing::OF_FINDER;
use crate::code::files::text;
use crate::foundation::values::{Way, is_of_git};

/// The most files that are looked through. The page says it as "500,000".
const MOST_FILES: usize = 500_000;

/// A larger file with what Git ignores is not read, because its rules would hold up every search.
const LARGEST_RULES: u64 = 256 * 1024;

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
pub(super) fn all_files(root: &Path) -> (Vec<Way>, bool) {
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
    let bytes = text::listed_bytes(&path).ok()?;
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
