//! What is in a folder of a codebase, one level at a time.

use std::path::Path;

use serde::Serialize;
use ts_rs::TS;

use super::Code;
use super::failure::CodeError;
use super::place::resolve;
use crate::foundation::values::{Way, is_of_git};

/// The most files and folders that are listed of one folder.
pub const MOST_ENTRIES: usize = 5_000;

/// The file in which the Finder keeps how it shows a folder.
pub(super) const OF_FINDER: &str = ".DS_Store";

/// What is in one folder of a codebase.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CodeFolder {
    /// The folder's way, which is empty for the codebase itself.
    #[ts(type = "string")]
    pub path: Way,
    /// The folders first, and each of the two by name.
    pub entries: Vec<CodeEntry>,
    /// Whether there are more than are listed.
    pub is_cut: bool,
}

/// A file or a folder of a codebase.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CodeEntry {
    /// Its name. A folder with nothing but another folder in it is one entry with that one, so this is the way to the last
    /// of them, such as `com/acme/shop`.
    pub name: String,
    pub is_folder: bool,
    /// Whether it is a package of Java, Kotlin, Scala or Groovy, which their people write as `com.acme.shop`.
    pub is_package: bool,
}

impl Code {
    /// What is in each of `folders`. One that is gone, or that is no folder any more, is left out.
    ///
    /// # Errors
    ///
    /// Fails when the folder of the codebase is not there.
    pub async fn list(&self, folders: Vec<Way>) -> Result<Vec<CodeFolder>, CodeError> {
        self.on_disk(move |root| {
            let listed = folders.into_iter().filter_map(|way| {
                let entries = resolve(root, &way).and_then(|folder| entries(&folder, &way));
                match entries {
                    Ok((entries, is_cut)) => Some(CodeFolder {
                        path: way,
                        entries,
                        is_cut,
                    }),
                    Err(error) => {
                        if let CodeError::System(cause) = error {
                            log::warn!("A folder of a codebase could not be listed: {cause}");
                        }
                        None
                    }
                }
            });
            Ok(listed.collect())
        })
        .await
    }
}

/// What is in `folder`, to which `way` leads, but for what nobody wants to see there, and whether there is more.
fn entries(folder: &Path, way: &Way) -> Result<(Vec<CodeEntry>, bool), CodeError> {
    let mut found = Vec::new();
    let mut is_cut = false;
    for entry in folder.read_dir()? {
        let entry = entry?;
        // The page cannot name a file whose name is no text.
        let Ok(name) = entry.file_name().into_string() else {
            continue;
        };
        if is_of_git(&name) || name == OF_FINDER {
            continue;
        }
        if found.len() == MOST_ENTRIES {
            is_cut = true;
            break;
        }
        let kind = entry.file_type()?;
        let is_folder = kind.is_dir() || (kind.is_symlink() && entry.path().is_dir());
        found.push((name, is_folder, kind.is_dir()));
    }
    found
        .sort_by_cached_key(|(name, is_folder, _)| (!is_folder, name.to_lowercase(), name.clone()));

    let mut steps: Vec<_> = way.as_str().split('/').map(str::to_owned).collect();
    let is_in_sources = (1..=steps.len()).any(|end| has_packages(&steps[..end]));
    let entries = found.into_iter().map(|(name, is_folder, is_own)| {
        let is_package = is_folder && is_in_sources;
        // What a link leads to is shown once the person opens it.
        let name = if is_own {
            let above = steps.len();
            steps.push(name);
            follow(folder, &mut steps, above);
            steps.split_off(above).join("/")
        } else {
            name
        };
        CodeEntry {
            name,
            is_folder,
            is_package,
        }
    });
    Ok((entries.collect(), is_cut))
}

/// Adds to `steps`, of which those from `above` on lead from `folder` to one in it, the folders that follow while each has
/// nothing but the next one in it.
fn follow(folder: &Path, steps: &mut Vec<String>, above: usize) {
    let mut path = folder.join(&steps[above]);
    // The folder that packages are in stays one of its own.
    while !has_packages(steps)
        && let Some(next) = only_folder(&path)
    {
        path.push(&next);
        steps.push(next);
    }
}

/// The folder in `folder` when there is nothing else, not even Git's own.
fn only_folder(folder: &Path) -> Option<String> {
    let mut only = None;
    for entry in folder.read_dir().ok()? {
        let entry = entry.ok()?;
        if entry.file_name() == OF_FINDER {
            continue;
        }
        if only.is_some() || !entry.file_type().ok()?.is_dir() {
            return None;
        }
        only = Some(entry.file_name().into_string().ok()?);
    }
    only.filter(|name| !is_of_git(name))
}

/// Whether the folders in the one at `steps` are packages, as Maven and Gradle lay them out: `src/main/java`.
fn has_packages(steps: &[String]) -> bool {
    matches!(steps, [.., src, _, language] if src == "src"
        && matches!(language.as_str(), "java" | "kotlin" | "scala" | "groovy"))
}
