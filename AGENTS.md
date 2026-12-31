# Strander

Strander is a desktop home for a person's knowledge and projects, built with Tauri 2: a Rust core and a React and
TypeScript page in the system webview. It is built for macOS first.

These rules bind everyone who changes this repository, people and agents alike. This file has what holds for every change.
What holds for one area is in a file of `docs/rules/`, listed in section 3.

---

## 1. Commands

Use the Node version in `.nvmrc` with pnpm, and stable Rust from rustup. Run everything from the repository's root.

```bash
pnpm install --frozen-lockfile  # exact install from the lockfile
pnpm check          # formatting, linters, types, every test that needs no window, and a build of the page
pnpm check:page     # its part for the page
pnpm check:rust     # its part for the Rust code
pnpm check:app      # a debug build of the app, and the tests in e2e/ that drive it
pnpm format         # format everything
pnpm board          # after a change in src/records/canvas: writes crates/board/src/engine/board.js
pnpm types          # after a change of a Rust type that the page gets: writes src/ipc/types
pnpm tauri dev      # the app, with hot reload
pnpm site           # the website of site/, with hot reload
pnpm tauri build    # the release app
```

- The gate is `pnpm check` and `pnpm check:app`. Merge a pull request only once "Check on Linux" passed, which runs their
  parts side by side. GitHub does not hold back one that failed. Only the one of a release goes by the checks of `main`.
  They run on a Mac after each merge: fix what fails there in a new pull request.
- The app of `e2e/` and the Rust tests are compiled with the same features, by `pnpm compile`, so that nothing is compiled twice. It makes the app before
  its unit tests: Tauri lets both write the files of the page to one folder, and at the same time one gets half of a file.
- Run the tests as an ordinary user: root ignores the read-only folders that some of them need.
- See a change working in the app too. Say in a pull request what only a person at a Mac can see and nobody has seen there.

---

## 2. Layout

```
crates/core/      strander-core: everything Strander does without a window. It never depends on Tauri
crates/agents/    strander-agents: what AI apps on this Mac may do here
crates/board/     strander-board: changes to a canvas for an AI app, by the same code as the page's
crates/mcp/       strander-mcp: the helper that an AI app starts, and the skills that it offers
crates/structure/ what the tests of the structure read the folders with
src-tauri/        the app crate: the window and the commands, and as little else as can be
src/              the page, in layers: styles, ipc, components, records, features, app
e2e/              the tests that drive the built app, each file alone and in any order
site/             the website. It takes the colours and the icon of the app, and nothing of it goes into the app
```

- The `mod.rs` of each Rust folder says at its top what the folder is for. Read that first.
- `README.md` stays short. `docs/your-data.md` tells a person where their files are and how to copy or restore them: a change to that goes there too.
- `pnpm tauri icon` makes every size of the icon of `src-tauri/icons/icon.svg`, but the sizes 16 and 24 in `icon.icns` are made of `icon-small.svg`. Of what it makes, only the files that are there now are kept.

---

## 3. Rules of an area

**Before you change something in an area, read its file.** A change can touch several. The `paths` at its top say
which files it is about. Claude Code loads it by itself with these, by a link in `.claude/rules/`. Any other tool has to open it.

| File in `docs/rules/` | What it is about |
| --- | --- |
| `rust.md` | the folders of the crates, commands, types and errors that cross to the page |
| `page.md` | the layers of the page, controls, colours, themes, spaces, icons and keys |
| `webview.md` | the locks of the window: content policy, capability, network, `e2e` server |
| `records.md` | the database, its versions, changes, deleting |
| `workspaces.md` | Home, Personal, workspaces and their page, projects, Activity, pinned notes, pins |
| `windows.md` | several windows, tabs, the two sides, back and forward, closing and quitting |
| `items.md` | items, folders, the contents, order, moving, scratches, saving |
| `documents.md` | the text of a document: Markdown, the editor, blocks, tables, presentation, look |
| `links.md` | links to files, lines and records, and live parts |
| `copies.md` | copies of a document for others |
| `canvas.md` | canvases, shapes, sheets, diagrams |
| `html-pages.md` | pages of HTML, how they are sealed and how their code runs |
| `trackers.md` | trackers, tickets, sprints, attachments, links to pull requests |
| `code.md` | codebases, their files and the editor of code |
| `linked-folders.md` | normal folders of the Mac, and moving and copying their files |
| `git.md` | Git: changes, commits, worktrees, blame, rollback |
| `github.md` | pull requests, reviews, and what is written to GitHub |
| `terminal.md` | the terminal |
| `search.md` | the search |
| `ai-apps.md` | what AI apps may do, their actions, skills and access |
| `notifications.md` | reminders and notifications |
| `releases.md` | versions, the changelog and the app that people download |

---

## 4. Conventions

- **A folder is one concept**, in the Rust code and in the page. Others use it only by its front door, `mod.rs` or `index.ts`, and folders depend
  in one direction. The tests of the structure hold it and say what is wrong. A new folder gets its place there.
- **A rule is checked once**, by the type that is read.
- **The words of the code**: an item of a tracker is a *ticket*, and an *item* is a document, a canvas, a page or a scratch. *Personal* is
  the workspace that is only the person's, which they see as *Home*. Never call what is in no project "personal".
- **A workspace is a tenant.** Every record but it is in exactly one and is reached only through its id.
- **There are no teams, roles or permissions yet.** Add no control or empty place for them.
- **No control without an effect.** A part of the design arrives with what it does, never before.
- **A test stands beside** what it proves when that needs no app, and in `tests/` when it does. A test of the page is in `__tests__` beside what it proves.
- **A rule of the linter** that does not fit is turned off in `eslint.config.js`, with the reason beside it, and in the code for one line at most.
- **Until 1.0.0** nothing in the code or the tests is there only to read, convert or protect old data. From then on, a change to whether an
  existing item is still valid or whole is tested with an item from before it, and the pull request says at its top what happens to existing items.
- **What a person reads in Strander** has American spelling.
- **Text** in code, commits and pull requests stands alone: it never refers to a plan or a tracker kept elsewhere.
- **Pull requests only**, with titles as Conventional Commits, merged by squashing.

---

## 5. Security

**These are promises to the person who uses Strander. Never weaken, skip or work around one to finish a task: stop and ask.**
The file of each area has them in full. This is what every change has to know.

- The core is trusted. The page is not: it draws text that AI sessions and other people wrote. It asks the core for everything through
  commands, holds no secret, reads no file and never reaches the network.
- A command never takes the path of a file or a folder, a program, a variable, a server or an address. The page names what the core
  looks up: an id, a way within a codebase, a branch. The two exceptions stand in a text: the address of a link of the web,
  which `WebAddress` checks, and that of an image of a pull request, which `ImageAddress` lets lead to GitHub's own servers alone.
- The core reaches the network for three things alone: Git's pull and push, the pull requests that the person turned on, with their images, and the
  releases of Strander on GitHub, at the start, once a day and when the person checks. It installs only what the owner's key signed, for the version that it is called.
- The person alone, by a press, sends something to GitHub, links a folder, attaches or saves a file, opens another app or the browser, opens a terminal, adds
  Strander to an AI app there, runs the code of a page, and downloads an update, installs it and restarts. No text, launch or action of an AI app does it, and a link of the web in an item opens the browser only when the person presses it.
- The processes that can be started are the person's shell, Git in a codebase that they linked, `gh`, and the app for a file that they open. Each is
  started in one place, which decides every argument. Tauri's updater starts what puts an update in place, and Strander again.
- Text is drawn as text, also Markdown, what GitHub or Git answers and what an AI app writes. HTML is drawn only in a sealed page. Of the
  tags in a text of GitHub, the few in `components/markdown/github/` become elements of ours.
- The content policy, `freezePrototype`, the locks on a window and what seals a page of HTML are never loosened for a feature.
- AI apps have the actions of `crates/agents` and nothing else. Nothing of Personal is told to one that the person did not open it to.
- The log never gets what a person wrote, the name of a file, what is in one, what a program, Git or GitHub said, nor a secret.
- The environment is read in `strander_core::foundation::config` alone. Launch arguments are not read.
- A database or a file that a newer Strander wrote, or that does not parse, is refused and never written over.
- Lockfiles are committed, and installs use them exactly. No package younger than a day is taken. A workflow pins each action to a commit, reads
  the repository's contents alone and has no secret. Only `release.yml` writes: the release and its pull request, in jobs that run no code of the repository.
  It alone has a secret too, the key of the updates, in the one step that signs.

Ask before adding a new kind of input, an action of AI apps that does more than these, a process, a local server, a secret or a network destination.

---

## 6. What goes into these rules

**By default a change adds no rule.** Write one only when all three hold:

1. Somebody who reads the code could break it in good faith.
2. No test, type or linter would stop them. When one could, write that instead.
3. It does harm: to a promise of security, to what people wrote, to a decision of the owner, or by a trap that costs hours.

| Where | What | Such as |
| --- | --- | --- |
| Here | what holds for a change anywhere in the repository | "The log never gets what a person wrote." |
| `docs/rules/` | what holds in one area | "Strander never forces a push." |
| Neither | how something looks or works, where it is, what was built | "The cable has a strand for each card of the first row." |

- What belongs in neither goes into a comment beside the code or into the pull request.
- A rule says what must or must never be, and why. It is one or two sentences, and tells nothing of how the feature works.
- Change or remove a rule in the same pull request as what it is about. A pull request that adds one says which harm it prevents.
- `__tests__/agent-rules.test.ts` holds the sizes. When it fails, take out what does not belong, and never raise a limit without the word of the owner.
- A new area gets a file, a line in section 3, and a symbolic link in `.claude/rules/`. An `@` import there would load every area in every session.
