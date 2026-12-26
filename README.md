# Rover

A desktop home for a person's knowledge and projects. It starts with the choice of a workspace. A workspace has
projects, and a project has plans and documents. A person has plans, documents, scratches and reminders of their own
beside them. Everything in Rover can be worked on by the
person or by an AI session.

Rover is built with Tauri 2: a Rust core, and a React and TypeScript page in the system webview. It is built for macOS
first. This version has workspaces and projects, plans and documents, which can be linked to each other, scratches for what is
written down in a hurry, and Home, a calm page to start the day with: what comes to mind, what there is to do today, and
what was worked on last. A terminal at the bottom of the window runs the person's own shell. Every plan has the same sections, and every document the same
look. Rover keeps all of it in files on the Mac, and signs nobody in yet.

Read [AGENTS.md](AGENTS.md) before changing anything.

---

## Running the app

You need macOS with the Xcode Command Line Tools, the Node version in `.nvmrc` with pnpm, and stable Rust from rustup.

```bash
pnpm install
pnpm tauri dev                               # the app, with hot reload for the page
pnpm tauri build --debug --bundles app       # an app to open: target/debug/bundle/macos/Rover.app
```

Start it with `ROVER_PROFILE=<name>` to keep that launch's workspaces apart from your own.

Your workspaces and projects are in `~/Library/Application Support/io.dwairi.rover/projects.json`, what is in each
project and in each workspace itself in a file of the folder `items` beside it, the reminders in the folder `reminders`,
and the log is in
`~/Library/Logs/io.dwairi.rover/`.