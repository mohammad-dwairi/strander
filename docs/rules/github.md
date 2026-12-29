---
paths:
  - "src/features/github/**"
  - "src/records/pull-request/**"
  - "src/app/spaces/pull-requests/**"
  - "crates/core/src/code/github/**"
  - "crates/core/src/records/code/review/**"
  - "crates/core/tests/code/github*"
  - "src-tauri/src/system/open/browser.rs"
---

# GitHub

- **Pull requests** are in the fourth panel at the left, `features/github/`, and the open one has a tab, `#128`, with what was said, its
  commits and its files. Strander reads them, and writes a review and a new one alone. It asks GitHub with `gh`, the person's own command-line tool, so it holds no key, and the panel says
  how to install it and to sign in where that is missing. A codebase names where they are by its remotes: the first one on github.com, `upstream` before
  `origin`, because in a fork they are there. It is off until the person turns it on for a codebase, `pull_requests_of`, which keeps the repository and
  not a yes: once the remote leads to another one it is off again.
- **A review** is written in the diff of a pull request, on a line or on several, and stays in Strander's database until the person sends it,
  `records/code/review/`. So it is there offline and at the next launch, and nobody else sees it. "Send review…" says what it comes to, and sends
  all of it as one: a comment, an approval or a request for changes. GitHub takes comments on the lines of a hunk alone, so nothing else offers
  one, and one commit in a review: what was written on an older commit goes before, in a review of its own. What GitHub refuses stays here with
  the reason. When the connection broke off, Strander says that it does not know, and never sends again by itself.
- **A new pull request** is of the branch that is checked out, `code/github/creating/` and `features/github/creating/`. "Create pull request…" is offered after a push, in the menu of the branch, in the panel "Git" and
  in "Pull requests". The core proposes its title and its text out of the commits, with the repository's own template, and the page the item whose key the branch names, such as `pay-12-faster`: it is linked once
  the pull request is there, and Strander writes nothing of it to GitHub. The person changes all of it and says whether it is a draft. A branch that is not on GitHub is pushed first, by them. What they typed
  stays until it is created or the app ends. When the connection broke off, Strander says that it does not know, and never creates one again by itself.
- **GitHub is asked once a minute** while the panel, a pull request or a tracker with a linked one is on screen, by "Refresh", and once after a push, because it answers each person only so often. What was
  read last stays when it cannot be asked, with the reason. A list, a talk or files that are longer than what was read say so.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- GitHub is asked about pull requests only once the person turned that on in the window, for each codebase and for the one repository that its remote leads
  to. The core looks this up again at every question. No command takes the name of a server, a repository or an address, and a remote on any other server
  is asked nothing.
- `gh` is started by `code/github/program/` alone, in no codebase, with a question that the core wrote and `github.com` as its server. What the page names goes in as
  a checked value: a number, a whole hash, the way of a file or the name of a branch. Every question but the two below only reads, and `crates/core/tests/code/github.rs` proves what `gh` is given. It
  cannot ask the person anything, looks for no newer version and tells its makers nothing. Its key stays with it: Strander never asks for it and
  never sees it.
- Two things are written to GitHub. One is a review, by `code/github/review/`, when the person presses "Send to GitHub" in the window. It goes to the repository that
  they turned on, about the commit that they saw. The dialog says which comments an AI app drafted. Nothing else sends one: no launch, no text, no action of an AI app and no second try. The page can ask for it, as
  it can type into a terminal, so what stands before the terminal stands before this too.
- The other is a pull request, by `code/github/creating/`, when the person presses "Create pull request" in the window, with the title and the text that they saw. It is of the branch that is checked out, which the page names so that no other
  one is taken, and goes to the repository that they turned on. The core finds the branch on GitHub itself. Nothing else creates one: no launch, no text, no action of an AI app and no second try. It pushes nothing: that is a press of its own.
- What GitHub answers was written by anybody. It is drawn as text and as Markdown like any other, a file up to 2 MB, and never gets into the log.
- The browser opens only when the person asks for it, by `system/open/browser.rs`, which makes the address itself: a pull request or the list of them on github.com, or the
  page of `gh`. No link in what GitHub answers opens it. One in an item does by a press, `links.md`.
