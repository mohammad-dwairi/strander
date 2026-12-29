# Your data

Where Strander keeps what you write, how to copy it, and how to go back to an older version.

## Where it is

Everything you keep is in the folder `~/Library/Application Support/io.dwairi.strander/`. The records are in one SQLite
database, `strander.db`, and the files that you attached to tickets are in `attachments`. The log is in
`~/Library/Logs/io.dwairi.strander/`.

A launch with `STRANDER_PROFILE=<name>` keeps its files in `profiles/<name>` within that folder.

## Making a copy

Quit Strander and copy the whole folder. The database alone is not enough: what was written last can still be in the file
`strander.db-wal` beside it, and attached files are not in it.

## Going back after an update

When a new Strander has to change the database, it first copies it to `strander-before-update.db` in the same folder,
which replaces the copy before. To go back to the Strander that you had:

1. Quit Strander.
2. Move `strander.db`, `strander.db-wal` and `strander.db-shm` elsewhere, as far as they are there.
3. Rename `strander-before-update.db` to `strander.db`.

What you wrote since the update is not in it.

## Coming from an older version

**Rover.** Strander was called Rover before. When Strander has no database yet, it copies the one of Rover out of
`~/Library/Application Support/io.dwairi.rover/`. It keeps nothing there and never changes that folder. What is written in
one of the two is not in the other from then on, so do not go on in Rover. Delete the folder once you no longer need it:
it still has what you delete in Strander.

**JSON files.** A Strander from before the database kept JSON files. The first start with the database reads them into it
and moves them, unchanged, into the folder `before-database`. To go back to such a Strander, quit, move `strander.db`,
`strander.db-wal` and `strander.db-shm` elsewhere, and move what is in `before-database` back. What you wrote since is then
in the database alone.
