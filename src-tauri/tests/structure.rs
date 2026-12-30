//! The folders of `src` depend on each other in one direction, so that each can be read and changed without the ones above it.

use strander_structure::Structure;

/// Each folder, from the bottom to the top. One uses only what stands before it, by way of its `mod.rs`.
const ORDER: [&str; 9] = [
    "logging",
    "no_network",
    "html_pages",
    "window",
    "system",
    "notifications",
    "updates",
    "commands",
    // The tests drive the built app with it. It stands for the system, so what is below asks it too, in that build alone.
    "e2e",
];

/// The configuration that the build made is the crate's own.
const EVERYWHERE: [&str; 2] = ["context", "e2e"];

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
