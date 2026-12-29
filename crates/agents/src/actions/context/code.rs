//! Where the code of a project is, for an app that then works there with its own tools. Nothing of a file is read here.

use serde_json::{Value, json};
use strander_core::code::git::Repository;
use strander_core::records::Codebase;

use crate::open::OpenFile;

/// The most changed files that are named.
const MOST_FILES: usize = 200;

/// The folder of a codebase, and what its repository says of it.
pub(super) async fn describe(codebase: &Codebase) -> Value {
    let folder = codebase.folder.as_path();
    let mut says = json!({
        "id": codebase.id,
        "folder": folder,
        "links_start_with": link_to(codebase, ""),
    });
    if !folder.is_dir() {
        says["is_missing"] = true.into();
        return says;
    }
    let Some(repository) = Repository::at(folder) else {
        return says;
    };
    // Without Git the folder is still worth knowing.
    if let Ok(state) = repository.state().await {
        says["branch"] = json!(state.branch);
        let files = state.changes.iter().take(MOST_FILES);
        says["changed_files"] = files
            .map(|change| json!({ "path": change.path.as_str(), "change": change.kind }))
            .collect();
        if state.is_cut || state.changes.len() > MOST_FILES {
            says["more_files_changed"] = true.into();
        }
    }
    says
}

/// The address with which a plan or a document links to the file at `way`. `file-links.ts` of the page reads it.
fn link_to(codebase: &Codebase, way: &str) -> String {
    let name = codebase.folder.as_path().file_name().unwrap_or_default();
    let place = format!("{}/{way}", name.to_string_lossy());
    let mut link = "strander://code/".to_owned();
    for byte in place.bytes() {
        if byte.is_ascii_alphanumeric() || b"/-_.~".contains(&byte) {
            link.push(byte.into());
        } else {
            link.push_str(&format!("%{byte:02X}"));
        }
    }
    link
}

pub(super) fn describe_file(codebase: &Codebase, file: &OpenFile) -> Value {
    let mut says = json!({
        "path": codebase.folder.as_path().join(file.path.as_str()),
        "link": link_to(codebase, file.path.as_str()),
    });
    if let Some((first, last)) = file.lines {
        says["selected_lines"] = json!({ "first": first, "last": last });
    }
    says
}
