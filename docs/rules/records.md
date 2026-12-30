---
paths:
  - "crates/core/src/records/**"
  - "crates/core/tests/records/**"
---

# The records

- **`Records` is the only way to what is kept.** Its functions are what a service would offer: async, with the id of a new record from the caller and the revision that a change was
  made on. A service takes the place of the database one day, and neither a command nor the page changes for it. Give every new kind of record the same shape.
- **Who wants to have rows changed that another folder writes** asks that one by a function, within the same transaction.
- **A list never reads what is written in an item.**
- **Until 1.0.0 nothing reads, converts or protects old data**, because Strander has no users yet. A change of a table, or of what one says, a new kind of item too,
  is made in `schema.sql` and raises `VERSION` in `records/database/opening.rs`. A database of an older version is set aside in its folder, and Strander begins
  with an empty one. A shape that changes gets no default and no second name for what is there already.
- **From 1.0.0 on, a change that affects what people already wrote is tested and highlighted**: whether an existing item is still valid, and whether all of
  it is still there. A test compares all of an item from before with what it is after, and the pull request says at its top what happens to existing items.
- **Every change is recorded with it**, in the same transaction, by an `Operation` of `records/database/changes/`. Give every new function that
  changes something its own. A move is kept as what it was asked with, and not as places.
- **Deleted for good means so.** What the changes say of a deleted record goes too, its bytes in `strander.db` are written over, and the file of an attachment is
  removed. All other changes go after 90 days. Only a database that was set aside still has it.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- A database or a file that a newer Strander wrote, or that does not parse, is refused and never written over. SQLite's
  messages name tables and columns in the log, and an error of a value never repeats it.
