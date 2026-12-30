use serde::Deserialize;

use super::{FileOfPullRequest, Hunk};
use crate::code::git::ChangeKind;
use crate::foundation::values::Way;

/// The commit where two branches parted.
#[derive(Deserialize)]
pub(super) struct Parted {
    pub(super) sha: String,
}

/// A file as GitHub's REST gives it.
#[derive(Deserialize)]
pub(in crate::code::github) struct ChangedFile {
    filename: String,
    status: String,
    previous_filename: Option<String>,
    additions: u32,
    deletions: u32,
    hunks: Vec<[u32; 4]>,
}

impl ChangedFile {
    /// Nothing for a name that no way has.
    pub(in crate::code::github) fn read(self) -> Option<FileOfPullRequest> {
        // A copy is a new file, whatever it was made of.
        let before = self.previous_filename.filter(|_| self.status == "renamed");
        Some(FileOfPullRequest {
            path: Way::parse(&self.filename).ok()?,
            path_before: before.and_then(|path| Way::parse(&path).ok()),
            kind: match &*self.status {
                "added" | "copied" => ChangeKind::Added,
                "removed" => ChangeKind::Removed,
                _ => ChangeKind::Modified,
            },
            additions: self.additions,
            deletions: self.deletions,
            hunks: (self.hunks.into_iter())
                .map(|[before, before_count, after, after_count]| Hunk {
                    before,
                    before_count,
                    after,
                    after_count,
                })
                .collect(),
        })
    }
}
