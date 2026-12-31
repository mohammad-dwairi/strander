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

- **GitHub is asked with `gh`**, the person's own command-line tool, so Strander holds no key.
- **It is off until the person turns it on for a codebase**, which keeps the repository and not a yes: once the remote leads to another one it is off again. Of the remotes
  `upstream` goes before `origin`, because in a fork the pull requests are there.
- **GitHub is asked once a minute** while something of it is on screen, by "Refresh", and once after a push, because it answers each person only so often. What was read last
  stays when it cannot be asked, with the reason.
- **A review stays in Strander's database until the person sends it**, also offline and at the next launch. GitHub takes comments on the lines of a hunk alone, and one
  commit in a review. What it refuses stays here with the reason.
- **A branch that is not on GitHub is pushed first, by the person.** Of an item that is linked to a new pull request, Strander writes nothing to GitHub.
- **When the connection broke off** while a review, an answer or a pull request was sent, Strander says that it does not know, and never sends again by itself.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- GitHub is asked about pull requests only once the person turned that on in the window, for each codebase and for the one repository that its remote leads
  to. The core looks this up again at every question. No command takes the name of a server, a repository or an address, and a remote on any other server
  is asked nothing.
- `gh` is started by `code/github/program/` alone, in no codebase, with a question that the core wrote and `github.com` as its server. What the page names goes in as
  a checked value: a number, a whole hash, the way of a file or the name of a branch. Every question but the four below only reads, and `crates/core/tests/code/github.rs` proves what `gh` is given. It
  cannot ask the person anything, looks for no newer version and tells its makers nothing. Its key stays with it: Strander never asks for it and
  never sees it.
- Four things are written to GitHub. One is a review, by `code/github/review/`, when the person presses "Send to GitHub" in the window. It goes to the repository that
  they turned on, about the commit that they saw. The dialog says which comments an AI app drafted. Nothing else sends one: no launch, no text, no action of an AI app and no second try. The page can ask for it, as
  it can type into a terminal, so what stands before the terminal stands before this too.
- Another is an answer to a comment, by `code/github/review/answering.rs`, when the person presses "Send to GitHub" below that comment, with the text that they see there. It is
  one at a time, about the one comment that it stands under, in the repository that they turned on. Nothing else sends one: no key, no launch, no text, no action of an AI app and no second try.
- The third is a pull request, by `code/github/creating/`, when the person presses "Create pull request" or "Create as draft" on its page, with the title and the text that they saw. It is of the branch that is checked out, which the page names so that no other
  one is taken, and goes to the repository that they turned on. The core finds the branch on GitHub itself. Nothing else creates one: no launch, no text, no action of an AI app and no second try. It pushes nothing: that is a press of its own.
- The last is the mark that a file was viewed, by `code/github/viewed/`, when the person ticks or clears its box in the window. It is of the one file, in the repository that they turned on,
  and GitHub shows it to nobody else. Nothing else sets one: no opening of a file, no launch, no text, no action of an AI app and no second try.
- The images of a pull request come from GitHub's own servers alone. `code/github/images/` makes the address itself, of the parts that one of a file that was dropped into a text on github.com can have, or one of a file in the repository
  that the person turned on. Any other is asked nothing, also the proxy of GitHub for the images of other sites. `gh` fetches it, so that its key stays with it, and follows only where GitHub itself leads. What comes is shown when its own bytes are a PNG, a JPEG, a GIF or a WebP of a size that
  can be drawn, never an SVG. The page draws it on a canvas, so the content policy stays as it is. Everywhere else a text loads no image.
- The HTML in a text of GitHub is never drawn as HTML. `components/markdown/github/` reads it tag by tag and makes elements of ours for the tags in `tags.ts`, which are among those that GitHub allows, with nothing of an attribute but the address of a link and an image, the words
  and the width of an image, the first number of a list and whether something is unfolded. Every other tag stays the text that it is. A tag gets no name, class, style, sign of ours or handler onto the page, and no parser of HTML comes among the dependencies for it. Nowhere else is HTML in a text more than text.
- What GitHub answers was written by anybody. It is drawn as text and as Markdown like any other, a file up to 2 MB, and never gets into the log.
- The browser opens only when the person asks for it, by `system/open/browser.rs`, which makes the address itself: a pull request or the list of them on github.com, or the
  page of `gh`. A link of the web in a description or a comment opens it too, by a press on that link, and by the rules of `links.md`. It always says the site that it
  leads to, because anybody can write one. No other link there leads anywhere.
