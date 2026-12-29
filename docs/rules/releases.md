---
paths:
  - ".github/workflows/release.yml"
  - ".github/workflows/title.yml"
  - "release-please-config.json"
  - ".release-please-manifest.json"
  - "Cargo.toml"
---

# Releases

- **The owner of the repository alone makes a release**, by merging the pull request "chore(main): release …". release-please keeps it open on
  `main`, with the next version and the changelog of the titles since the last one. Never merge it without their word.
- **The versions stay 0.x as long as the app has no certificate of Apple.** Until 1.0 a `feat` or a breaking change raises the minor
  version, and anything else the patch version, so nothing gets to 1.0 by itself.
- **Never change a version by hand**, nor `CHANGELOG.md` or `.release-please-manifest.json`. The version is in `package.json`,
  `Cargo.toml` and `Cargo.lock`. `tauri.conf.json` has none, so that Tauri takes the one of `Cargo.toml`.
- **That pull request needs no checks of its own.** A workflow opened it, so GitHub holds them until a person approves them, and each
  merge to `main` makes it anew. It changes the version and the changelog alone, so "Check on Linux" has to have passed on the
  commit of `main` that it stands on. This is why the rules of `main` on GitHub do not require that check: it would block every release.
- The app is signed by itself only, with no secret of Apple. macOS blocks a downloaded one until its person allows it, and
  the README says how. An app of a person with a certificate needs the hardened runtime too, and to be notarized.
- **A release stays a draft until its app is attached**, because GitHub lets nothing be attached to a published one. When its build
  fails, run the failed jobs again, or start Release by hand on `main` with its tag. When the code is at fault, fix it in a new release.
- After a change to how the app is built, start Release by hand on `main` without a tag: it builds the app and releases nothing.
