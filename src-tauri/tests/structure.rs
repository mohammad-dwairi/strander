//! The folders of `src` depend on each other in one direction, so that each can be read and changed without the ones above it.

use std::collections::BTreeSet;
use std::fs;
use std::path::Path;

/// Each folder, from the bottom to the top. One uses only what stands before it, by way of its `mod.rs`.
const ORDER: [&str; 8] = [
    "logging",
    "no_network",
    "html_pages",
    "window",
    "system",
    "notifications",
    "commands",
    // The tests drive the built app with it. It stands for the system, so what is below asks it too, in that build alone.
    "e2e",
];

/// The folders that the files in `folder` name after `crate::`.
fn used_in(folder: &Path) -> BTreeSet<String> {
    let mut used = BTreeSet::new();
    for entry in fs::read_dir(folder).unwrap() {
        let path = entry.unwrap().path();
        if path.is_dir() {
            used.append(&mut used_in(&path));
        } else if path.extension().is_some_and(|ending| ending == "rs") {
            let text = fs::read_to_string(&path).unwrap();
            for place in text.split("crate::").skip(1) {
                let name = place.split(|sign: char| !sign.is_alphanumeric() && sign != '_');
                used.insert(name.take(1).collect());
            }
        }
    }
    used
}

#[test]
fn should_let_a_folder_use_only_the_ones_below_it() {
    let source = Path::new(env!("CARGO_MANIFEST_DIR")).join("src");
    for (at, folder) in ORDER.iter().enumerate() {
        for used in used_in(&source.join(folder)) {
            // The configuration that the build made is the crate's own.
            let is_allowed = ["context", "e2e"].contains(&used.as_str())
                || ORDER[..=at].contains(&used.as_str());
            assert!(
                is_allowed,
                "`{folder}` uses `{used}`, which is above it or unknown"
            );
        }
    }
}

#[test]
fn should_know_every_folder() {
    let source = Path::new(env!("CARGO_MANIFEST_DIR")).join("src");
    let folders: BTreeSet<_> = (fs::read_dir(source).unwrap())
        .map(|entry| entry.unwrap())
        .filter(|entry| entry.path().is_dir() && entry.file_name() != "bin")
        .map(|entry| entry.file_name().into_string().unwrap())
        .collect();

    assert_eq!(folders, ORDER.map(str::to_owned).into());
}
