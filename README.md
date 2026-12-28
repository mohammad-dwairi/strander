# Strander

A desktop home for a person's knowledge and projects. Everybody has a workspace
called Personal, which is only theirs and has their scratches and reminders, and can have others beside it. A workspace has documents of its own and
projects, and a project has plans, documents and canvases. Everything in Strander can be worked on by the
person or by an AI session.

Strander is built with Tauri 2: a Rust core, and a React and TypeScript page in the system webview. It is built for macOS
first. This version has workspaces and projects, plans, documents and canvases, which can be linked to each other, scratches for what is
written down in a hurry, and Home, a calm page to start the day with: what comes to mind, what there is to do today, and
what was worked on last. A terminal at the bottom of the window runs the person's own shell. A project can have the folders of its
code linked to it, whose files are read and changed beside its plans, with Git: what was changed, commits, branches, pull and push. Every plan has the same sections, and every document the same
look. A canvas is a board without edges, for cards, pages of light or dark paper, the items themselves, groups around them and lines between them. It
has diagrams too: flowcharts, UML, tables and sequences, which can be pasted as Mermaid. An announcement stays at the top of a home page until it is deleted, and what is pinned there is always at hand. Strander keeps all of it in files on the Mac, and signs nobody in yet.

Read [AGENTS.md](AGENTS.md) before changing anything.

---

## Running the app

You need macOS with the Xcode Command Line Tools, the Node version in `.nvmrc` with pnpm, and stable Rust from rustup.

```bash
pnpm install
pnpm tauri dev                               # the app, with hot reload for the page
pnpm tauri build --debug --bundles app       # an app to open: target/debug/bundle/macos/Strander.app
```

Start it with `STRANDER_PROFILE=<name>` to keep that launch's workspaces apart from your own.

To close the window ends nothing: what runs in the terminals goes on, and a click on the icon in the Dock brings the window back. ⌘Q quits, and asks first while a program runs in a terminal.

Everything you keep is in one SQLite database, `strander.db` in `~/Library/Application Support/io.dwairi.strander/`, and the log
is in `~/Library/Logs/io.dwairi.strander/`. To copy the database, quit Strander and take the whole folder: what was written last
can still be in the file `strander.db-wal` beside it.

When a new Strander has to change the database, it first copies it to `strander-before-update.db` in the same folder, which
replaces the copy before. To go back to the Strander that you had, quit, move `strander.db` and the files whose names start with
it elsewhere, and give the copy the name `strander.db`. What you wrote since the update is not in it.

Strander was called Rover before. When it starts for the first time, it copies the database of Rover, which stays as it was in
`~/Library/Application Support/io.dwairi.rover/`. What is written in one of the two is not in the other from then on, so
do not go on in Rover. Delete that folder once you no longer need it: it still has what you delete in Strander.

A Strander from before the database kept JSON files. The first start with the database reads them into it and moves them,
unchanged, into the folder `before-database`. To go back to such a Strander, quit, move `strander.db` and the files whose names
start with it elsewhere, and move what is in `before-database` back. What you wrote since is then in the database alone.
