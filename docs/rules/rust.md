---
paths:
  - "crates/**/*.rs"
  - "src-tauri/**/*.rs"
---

# The Rust code

- **A folder is one concept**: it keeps its own data, and its `mod.rs` says what others get. At its root stands only what the concept begins
  with, and what is a concept of its own within it gets a folder there, also when that has one file. A file is as long as its one task needs.
- **Folders depend in one direction**, in the order of `tests/structure.rs` of the app crate, of `crates/core` and of `crates/agents`. What is lower tells
  of something by a callback, such as the `Hooks` of the database, and never by naming what is above it.
- **What differs on a Mac** is in a `macos.rs` beside what stands for it elsewhere, in the folder of its concept. The tests' answers for the person and the
  system are in `src-tauri/src/e2e` alone, which no other build has.
- **A rule is checked once**, by the type that is read: see `foundation/values/` and the `mod.rs` of each record. The same type reads what
  the page sends and what the file holds.
- **A command** takes one structure that refuses unknown fields, in a parameter `args` of type `Checked<T>`, calls one
  function of the core, and returns its result or a `CommandError`. It is `async`. Add it in five places at once: the
  function, the handler, `build.rs`, the capability, and `src/ipc/commands.ts`. Tests compare the lists.
- **A type that crosses to the page** derives `TS` with `#[ts(export)]`. Commit what `pnpm types` writes.
- **An error** reaches the page as a kind, a stable code and a message. The page words it from the code, in
  `records/words/error-words.ts`.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- The environment is read in `strander_core::foundation::config` alone, which refuses a value it does not know. Of the variables of others the helper reads `CLAUDE_PROJECT_DIR`, the folder of the app that started it. A shell inherits it
  without Strander's own variables. Launch arguments are not read.
- The log never gets what a person wrote, nor a secret. It masks secrets as a net under that rule, and limits how much
  the page and the core can write.
