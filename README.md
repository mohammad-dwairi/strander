# Rover

A desktop home for a person's knowledge and projects. Each project has one goal, and everything in Rover can be worked
on by the person or by an AI session.

Rover is built with Tauri 2: a Rust core, and a React and TypeScript page in the system webview. It is built for macOS
first. This version has Home and projects. It keeps them in a file on the Mac, and signs nobody in yet.

Read [AGENTS.md](AGENTS.md) before changing anything.

---

## Running the app

You need macOS with the Xcode Command Line Tools, the Node version in `.nvmrc` with pnpm, and stable Rust from rustup.

```bash
pnpm install
pnpm tauri dev                               # the app, with hot reload for the page
pnpm tauri build --debug --bundles app       # an app to open: target/debug/bundle/macos/Rover.app
```

Start it with `ROVER_PROFILE=<name>` to keep that launch's projects apart from your own.

Your projects are in `~/Library/Application Support/io.dwairi.rover/projects.json`, and the log is in
`~/Library/Logs/io.dwairi.rover/`.
