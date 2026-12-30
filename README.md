<div align="center">

<img src="src-tauri/icons/icon.png" alt="The icon of Strander" width="128">

# Strander

**One home for your work, whichever AI you use.**

<p>
  <a href="https://github.com/mohammad-dwairi/strander/releases/latest"><img alt="The newest version" src="https://img.shields.io/github/v/release/mohammad-dwairi/strander?label=version&labelColor=262b36&color=4143b6"></a>
  <img alt="macOS 14 or newer" src="https://img.shields.io/badge/macOS_14%2B-26272b?logo=apple&logoColor=white">
  <img alt="Tauri 2" src="https://img.shields.io/badge/Tauri_2-24C8D8?logo=tauri&logoColor=white">
  <img alt="Rust" src="https://img.shields.io/badge/Rust-B7410E?logo=rust&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB">
  <img alt="TypeScript" src="https://img.shields.io/badge/dynamic/regex?url=https%3A%2F%2Fraw.githubusercontent.com%2Fmohammad-dwairi%2Fstrander%2Fmain%2Fpackage.json&search=%22typescript%22%3A%20%22%5B~%5E%5D%3F(%5Cd%2B%5C.%5Cd%2B)&replace=TypeScript%20%241&label=&color=3178C6&logo=typescript&logoColor=white">
</p>

</div>

AI agents made work faster, and scattered it. A decision ends up in one chat, a plan in another, and a diagram in a tool
that you never open again.

A strander is a machine that winds many strands into one. This one does it for your work: documents, diagrams,
trackers and code stand side by side, and look like they belong together.

Your agents work here too. They read the plan, take a ticket and write down what was decided. You see what they change,
and can undo it.

Strander is not another AI app, and has no chat of its own. Keep the agents you like and switch when you want: what you
know stays here.

## Install

Download the `.dmg` of the newest version from [Releases](https://github.com/mohammad-dwairi/strander/releases), open it
and drag Strander into Applications. It needs a Mac with Apple silicon and macOS 14 or newer.

Apple has not checked the app, so macOS blocks it the first time. Try to open it once, then press **Open Anyway** in
System Settings, under Privacy & Security.

Strander looks for a newer version at its start and once a day, and marks the gear at the top when there is one. It installs it
only when you press for that, there or under **Check for Updates…** in the Strander menu. Version 0.6.0 and older ones do not
have that yet, so install the next one by hand.

## Build it yourself

You need macOS 14 or newer with the Xcode Command Line Tools, [Node.js](https://nodejs.org) in the version of
[`.nvmrc`](.nvmrc), [pnpm](https://pnpm.io) and stable [Rust](https://rustup.rs).

```bash
pnpm install --frozen-lockfile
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
