//! The files of a codebase, on a real disk.

mod entries;
mod moving;
mod searching;

use std::path::Path;

use strander_core::code::files::Code;
use strander_core::foundation::values::Way;
use strander_core::records::FolderOnMac;

fn chosen(folder: &Path) -> FolderOnMac {
    FolderOnMac::choose(folder, Path::new("/nowhere"), &[]).unwrap()
}

/// A codebase on the disk, and what leads to its files.
fn code() -> (tempfile::TempDir, Code) {
    let folder = tempfile::tempdir().unwrap();
    let code = Code::new(chosen(folder.path()).as_path());
    (folder, code)
}

fn way(text: &str) -> Way {
    Way::parse(text).unwrap()
}
