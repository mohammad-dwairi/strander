//! The folders of `src` depend on each other in one direction, so that each can be read and changed without the ones above it.

use strander_structure::Structure;

/// Each concept, from the bottom to the top. One uses only what stands before it, by way of its `mod.rs`.
const ORDER: [&str; 43] = [
    "open",
    "wire",
    "access",
    "claims",
    // What every action needs: to refuse, to read what it is given and to say what it did.
    "actions/refusal",
    "actions/given",
    "actions/places",
    "actions/done",
    "actions/around",
    "actions/repositories",
    "actions/instructions",
    // The actions, by what they are about.
    "actions/person",
    "actions/projects",
    "actions/folders",
    "actions/reminders",
    "actions/questions",
    "actions/changes",
    "actions/search",
    "actions/items/saving",
    "actions/items/replacing",
    "actions/items/versions",
    "actions/items/answering",
    "actions/items/documents",
    "actions/items/pages",
    "actions/items/canvases",
    "actions/items/tours",
    "actions/items/reading",
    "actions/items/linking",
    "actions/trackers",
    "actions/pull_requests",
    "actions/pull_requests/linking",
    "actions/pull_requests/reading",
    "actions/pull_requests/commenting",
    "actions/tickets",
    "actions/contents",
    "actions/context",
    "actions/beginning",
    // The list of all of them, and what leads each to its folder.
    "actions",
    "sessions",
    "apps",
    "connection",
    "door",
    "agents",
];

fn structure() -> Structure {
    Structure::read(env!("CARGO_MANIFEST_DIR"), &ORDER, &[])
}

#[test]
fn should_let_a_folder_use_only_the_ones_below_it() {
    assert_eq!(structure().out_of_order(), [""; 0]);
}

#[test]
fn should_give_every_folder_a_place() {
    assert_eq!(structure().without_place(), [""; 0]);
}
