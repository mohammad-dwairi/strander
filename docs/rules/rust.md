---
paths:
  - "crates/**/*.rs"
  - "src-tauri/**/*.rs"
---

# The Rust code

- **What is lower tells of something by a callback**, such as the `Hooks` of the database, and never by naming what is above it.
- **At the root of a folder stands only what the concept begins with.** What is a concept of its own within it gets a folder there, also when that has one file.
- **What differs on a Mac** is in a `macos.rs` beside what stands for it elsewhere. The tests' answers for the person and the system are in `src-tauri/src/e2e`
  alone, which no other build has.
- **A command** takes one structure that refuses unknown fields, in a parameter `args` of type `Checked<T>`, calls one
  function of the core, and returns its result or a `CommandError`. It is `async`. Add it in five places at once: the
  function, the handler, `build.rs`, the capability, and `src/ipc/commands.ts`.
- **A type that crosses to the page** derives `TS` with `#[ts(export)]`. Commit what `pnpm types` writes.
- **An error** reaches the page as a kind, a stable code and a message. The page words it from the code, in `records/words/error-words.ts`.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- The environment is read in `strander_core::foundation::config` alone, which refuses a value it does not know. Of the variables of others the helper reads `CLAUDE_PROJECT_DIR`, the folder of the app that started it. A shell inherits it
  without Strander's own variables. Launch arguments are not read.
- The log never gets what a person wrote, nor a secret. It masks secrets as a net under that rule, and limits how much
  the page and the core can write.
