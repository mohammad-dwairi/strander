---
paths:
  - "crates/core/src/records/**"
  - "crates/core/tests/records/**"
  - "crates/core/tests/fixtures/**"
---

# The records

- **Where records are kept.** `strander_core::records::Records` is the only way to them. Its functions are what a service
  would offer: async, with the id of a new record from the caller and the revision that a change was made on. Today a
  database is behind them. A service takes its place there, and neither a command nor the page changes for it. Give
  every new kind of record the same shape.
- **One folder writes a table**, also the rows that others want to have changed in it: they ask it by a function, within the same transaction. The
  structure test of `crates/core` names the one of each table. Where folders and items stand is one order for both, which `content/order` alone writes.
  What is done with several kinds of records is in `records/across`, and may read all of their tables.
- **One database**, `strander.db` in the data folder: SQLite, compiled into the app. `records/database/` opens it, and nothing
  else does. Each function there is one transaction. An id is that of one record of its kind in the whole database. A list
  never reads what is written in an item.
- **A new version of the database** is a new step at the end of `STEPS` in `records/database/update/`, beside the change of
  `schema.sql`: for a change of a table or of what one says, a new kind of item too. A step that was released never changes.
  Before the first one that a database takes, Strander copies it to `strander-before-update.db`, in the place of the copy before.
  A step that fails leaves everything as it was, and the person is told. Then store a database of the new version in
  `tests/fixtures/databases`, with the command in `tests/records/database/versions.rs`: every later Strander opens each of them there. A
  stored one never changes.
- **From Strander's first release on, a change that affects what people already wrote is tested and highlighted.** That is any
  change to whether an existing item is still valid, or whether all of it is still there: its shape, its limits, how it is
  read or how it is written back. A test takes an item from before the change and compares all of its content after it, and
  the pull request says at its top what happens to existing items. Until that release the rule does not bind.
- **Every change is recorded with it**, in the same transaction, by an `Operation` of `records/database/changes/`: who did it, when,
  and what was and is. It is there for what undoes a change or sends it on, and nothing reads it yet. An operation has all
  that one call did. The saves of one item within ten minutes are joined into one, which takes a new and higher id. A move
  is kept as what it was asked with, a folder and what stands behind, and not as places. Give every new function that
  changes something its own.
- **Deleted for good means so.** When an item, a reminder, an announcement, a tracker, a ticket, a comment, an attachment, a review or a project is deleted, what the changes say of it goes too, and
  its bytes in `strander.db` are written over. The file of an attachment is removed. All other changes go after 90 days. The copy from before an update still has
  it, until the next one, and so does the `rover.db` that was copied.
- **The files of an older Strander** are read into a new database all at once, or the database is not made and the person is
  told which kind of file is damaged. After that they are moved into the folder `before-database` and never deleted. A
  `projects.json` without records stays behind, which an older Strander refuses, so that it never begins anew beside the
  database. `tests/records/across/importing.rs` has a file of every version there was: never change what these say.
- **Strander was called Rover once.** When it has no database yet, it copies `rover.db` out of the folder `io.dwairi.rover`
  beside its own, at its first start, and never changes that folder. Nothing else has the old name.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- A database or a file that a newer Strander wrote, or that does not parse, is refused and never written over. SQLite's
  messages name tables and columns in the log, and an error of a value never repeats it.
