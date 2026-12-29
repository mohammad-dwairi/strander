<div align="center">

<img src="src-tauri/icons/icon.png" alt="The icon of Strander" width="128">

# Strander

A desktop home for your knowledge and projects.

<p>
  <img alt="macOS" src="https://img.shields.io/badge/macOS-26272b?logo=apple&logoColor=white">
  <img alt="Tauri 2" src="https://img.shields.io/badge/Tauri_2-24C8D8?logo=tauri&logoColor=white">
  <img alt="Rust" src="https://img.shields.io/badge/Rust-B7410E?logo=rust&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white">
</p>

</div>

Strander keeps plans, documents, canvases, trackers and code side by side, for you and the AI apps that you allow.
What you write is kept on your Mac, and there is no account.

## Getting started

You need macOS with the Xcode Command Line Tools, [Node.js](https://nodejs.org) in the version of [`.nvmrc`](.nvmrc),
[pnpm](https://pnpm.io) and stable [Rust](https://rustup.rs).

```bash
pnpm install
pnpm tauri dev      # run the app, with hot reload
pnpm tauri build    # build the release app
```

## Development

```bash
pnpm check          # formatting, linters, types and tests
pnpm check:app      # the tests that drive the built app
```

Read [AGENTS.md](AGENTS.md) before you change anything: it has the layout, the conventions and the security rules.
[Your data](docs/your-data.md) says where Strander keeps its files, and how to copy or restore them.
