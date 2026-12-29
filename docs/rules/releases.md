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
  `main`, with the next version and the changelog of the titles since the last one. Never merge it for them.
- **The versions stay 0.x as long as the app has no certificate of Apple.** Until 1.0 a `feat` or a breaking change raises the minor
  version, and anything else the patch version, so nothing gets to 1.0 by itself.
- **Never change a version by hand**, nor `CHANGELOG.md` or `.release-please-manifest.json`. The version is in `package.json`,
  `Cargo.toml` and `Cargo.lock`. `tauri.conf.json` has none, so that Tauri takes the one of `Cargo.toml`.
- A workflow opened that pull request, so GitHub holds its checks until the owner presses "Approve workflows to run" on it.
- The app is signed by itself only, with no secret of Apple. macOS blocks a downloaded one until its person allows it, and
  the README says how. An app of a person with a certificate needs the hardened runtime too, and to be notarized.
- The release is there before its app is built. After a change to how the app is built, start Release by hand on `main` first:
  it builds the app and releases nothing.
- When a build of a release fails, run its failed jobs again. When the code is at fault, fix it in a new release.
