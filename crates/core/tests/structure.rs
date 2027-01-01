//! The folders of `src` depend on each other in one direction, and each table of the database is written in one of them, so that
//! each can be read and changed without the ones above it.

use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::Path;

use strander_structure::{Structure, is_in};

/// Each concept, from the bottom to the top. One uses only what stands before it, by way of its `mod.rs`.
const ORDER: [&str; 42] = [
    "foundation/values",
    "foundation/local_files",
    "foundation/config",
    "foundation/logging",
    "foundation/programs",
    "html_pages",
    "terminals",
    "records/database",
    // Where a record is, in a project or in a workspace itself, and which of these are open to AI apps.
    "records/places/ai_access",
    "records/places/workspace",
    "records/places/project",
    "records/places/place",
    "records/people",
    "records/saving",
    "records/content/link",
    "records/content/order",
    "records/content/folder",
    "records/content/item",
    "records/home/pinned_note",
    "records/home/pin",
    "records/home/reminder",
    "records/code/folder_on_mac",
    "records/code/codebase",
    "records/code/linked_folder",
    "records/code/review",
    "records/tracker/sprint",
    "records/tracker/board",
    "records/tracker/ticket",
    "records/tracker/planning",
    "records/tracker/overview",
    "records/question",
    // What is done with records of several kinds at once.
    "records/across/deleting",
    "records/across/moving",
    "records/across/undo",
    "records/across/activity",
    "records/across/pulse",
    "records/across/search",
    // Puts the parts of the records together, for what uses them.
    "records",
    "notifications",
    "code/files",
    "code/git",
    "code/github",
];

/// The folder that writes each table, with everything that others want to have changed in it.
const WRITERS: [(&str, &str); 30] = [
    ("pinned_notes", "records/home/pinned_note"),
    ("attachments", "records/tracker/ticket/attachment"),
    ("changes", "records/database/changes"),
    ("codebases", "records/code/codebase"),
    ("comment_answers", "records/content/item/comment"),
    ("comments", "records/tracker/ticket/comment"),
    ("criteria", "records/tracker/ticket/criterion"),
    ("deleted_files", "records/tracker/ticket/attachment"),
    ("document_comments", "records/content/item/comment"),
    ("folders", "records/content/folder"),
    ("items", "records/content/item"),
    ("linked_folders", "records/code/linked_folder"),
    ("links", "records/content/link"),
    ("open_to_ai", "records/places/ai_access"),
    ("operations", "records/database/changes"),
    ("people", "records/people"),
    ("pins", "records/home/pin"),
    ("projects", "records/places/project"),
    ("questions", "records/question"),
    ("reminders", "records/home/reminder"),
    ("review_comments", "records/code/review"),
    ("reviews", "records/code/review"),
    ("sprints", "records/tracker/sprint"),
    ("ticket_links", "records/tracker/ticket/link"),
    ("ticket_pull_requests", "records/tracker/ticket/link"),
    ("tickets", "records/tracker/ticket"),
    ("tracker_columns", "records/tracker/board"),
    ("trackers", "records/tracker/board"),
    ("versions", "records/content/item/version"),
    ("workspaces", "records/places/workspace"),
];

/// Where folders and items stand is one row of places for both, so what says it is written here for both.
const PLACES: (&str, [&str; 2]) = ("records/content/order", ["folders", "items"]);

/// The names of the records everywhere: their error, and the type whose functions each folder adds to.
const EVERYWHERE: [&str; 2] = ["records/RecordError", "records/Records"];

fn structure() -> Structure {
    Structure::read(env!("CARGO_MANIFEST_DIR"), &ORDER, &EVERYWHERE)
}

#[test]
fn should_let_a_folder_use_only_the_ones_below_it() {
    assert_eq!(structure().out_of_order(), [""; 0]);
}

#[test]
fn should_give_every_folder_a_place() {
    assert_eq!(structure().without_place(), [""; 0]);
}

/// The tables that `code` writes.
fn written_by(code: &str) -> BTreeSet<&str> {
    ["INSERT INTO ", "UPDATE ", "DELETE FROM "]
        .iter()
        .flat_map(|statement| code.split(statement).skip(1))
        .filter_map(|rest| {
            rest.split(|sign: char| !sign.is_ascii_lowercase() && sign != '_')
                .next()
        })
        .filter(|table| !table.is_empty())
        .collect()
}

#[test]
fn should_let_one_folder_write_each_table() {
    let writers = BTreeMap::from(WRITERS);
    for (path, code) in structure().sources() {
        for table in written_by(code) {
            let writer = writers
                .get(table)
                .unwrap_or_else(|| panic!("nobody has `{table}`"));
            let is_place = is_in(path, PLACES.0) && PLACES.1.contains(&table);
            assert!(
                is_in(path, writer) || is_place,
                "`{path}` writes `{table}`, which is what `{writer}` does"
            );
        }
    }
}

#[test]
fn should_know_who_writes_every_table() {
    let schema = Path::new(env!("CARGO_MANIFEST_DIR")).join("src/records/database/schema.sql");
    let schema = fs::read_to_string(schema).unwrap();
    let tables: BTreeSet<_> = (schema.split("CREATE TABLE ").skip(1))
        .filter_map(|rest| rest.split_whitespace().next())
        .collect();

    assert_eq!(tables, WRITERS.map(|(table, _)| table).into());
}
