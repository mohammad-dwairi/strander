---
paths:
  - "crates/core/src/records/**"
  - "crates/core/tests/records/**"
  - "crates/core/tests/fixtures/**"
---

# The records

- **`Records` is the only way to what is kept.** Its functions are what a service would offer: async, with the id of a new record from the caller and the revision that a change was
  made on. A service takes the place of the database one day, and neither a command nor the page changes for it. Give every new kind of record the same shape.
- **Who wants to have rows changed that another folder writes** asks that one by a function, within the same transaction.
- **A list never reads what is written in an item.**
- **A new version of the database** is a new step at the end of `STEPS` in `records/database/update/`, beside the change of
  `schema.sql`: for a change of a table or of what one says, a new kind of item too. A step that was released never changes.
  A step that fails leaves everything as it was, and the person is told. Then store a database of the new version in
  `tests/fixtures/databases`, with the command in `tests/records/database/versions.rs`: every later Strander opens each of them there. A
  stored one never changes.
- **Until 1.0.0 nothing protects what an older Strander kept.** Add no code and no test that only reads, converts or keeps old data, and change the shape of
  the records directly. From 1.0.0 on, a change to whether an existing item is still valid or whole is tested with an item from
  before it, whose content is compared after it, and the pull request says at its top what happens to existing items.
- **Every change is recorded with it**, in the same transaction, by an `Operation` of `records/database/changes/`. Give every new function that
  changes something its own. A move is kept as what it was asked with, and not as places.
- **Deleted for good means so.** What the changes say of a deleted record goes too, its bytes in `strander.db` are written over, and the file of an attachment is
  removed. All other changes go after 90 days. Only the copy from before an update still has it, until the next one, and the `rover.db` that was copied.
- **Strander was called Rover once.** Without a database it copies `rover.db` out of the folder `io.dwairi.rover` beside its own, and never changes that folder.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- A database or a file that a newer Strander wrote, or that does not parse, is refused and never written over. SQLite's
  messages name tables and columns in the log, and an error of a value never repeats it.
