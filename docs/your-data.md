# Your data

Where Strander keeps what you write, how to copy it, and what an update does to it.

## Where it is

Everything you keep is in the folder `~/Library/Application Support/io.dwairi.strander/`. The records are in one SQLite
database, `records.db`, and the files that you attached to tickets are in `attachments`. The log is in
`~/Library/Logs/io.dwairi.strander/`.

A launch with `STRANDER_PROFILE=<name>` keeps its files in `profiles/<name>` within that folder.

## Making a copy

Quit Strander and copy the whole folder. The database alone is not enough: what was written last can still be in the file
`records.db-wal` beside it, and attached files are not in it.

## After an update

Until version 1.0.0 a new Strander does not read what an older one kept in another way. When the database has changed, it sets
the old one aside as `records-version-<number>-<moment>.db` in the same folder and begins with an empty one. Up to version 0.3.0
the database was called `strander.db`, which stays where it is. Delete these files once you no longer need them: they still have
what you delete in Strander. To go back, quit Strander, move `records.db`, `records.db-wal` and `records.db-shm` elsewhere, give
the old one its name, `records.db`, and open the Strander that wrote it.
