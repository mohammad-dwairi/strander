# Strander

Strander is a desktop home for a person's knowledge and projects, built with Tauri 2: a Rust core and a React and
TypeScript page in the system webview. It is built for macOS first.

These rules bind everyone who changes this repository, people and agents alike. The security rules of section 4 are
promises to the person who uses Strander. Never weaken, skip or work around one to finish a task: stop and ask.

---

## 1. Commands

Use the Node version in `.nvmrc` with pnpm, and stable Rust from rustup. Run everything from the repository's root.

```bash
pnpm install        # exact install from the lockfile
pnpm check          # formatting, linters, types, every test that needs no window, and a build of the page
pnpm check:page     # its part for the page
pnpm check:rust     # its part for the Rust code
pnpm check:app      # a debug build of the app, and the tests in e2e/ that drive it
pnpm format         # format everything
pnpm board          # write the code of a canvas that the core runs, in crates/board/src/engine/board.js
pnpm types          # write the page's types of the core's Rust types, in src/ipc/types
pnpm tauri dev      # the app, with hot reload
pnpm tauri build    # the release app
```

The gate is `pnpm check` and `pnpm check:app`. `.github/workflows/check.yml` runs both on Linux at every push to a
pull request, which merges only when they pass. No pull request starts a Mac there, because its minutes cost much more: a
person does, with "Run workflow" of Check on GitHub and the branch. Say in a pull request what only a Mac can show and
nobody has seen there. Run the tests as an ordinary user, because root ignores the read-only folders that some of them
need. See a change working in the app too.

---

## 2. Layout

```
crates/core/        strander-core: everything Strander does without a window. It never depends on Tauri
  src/foundation/   what knows nothing of Strander: `values/`, which hold their own rule, such as an id or a line of text,
                    `config/`, `logging/`, `local_files/`, which are written atomically, and `programs/`, how Git and `gh` are run
  src/html_pages/   what a page of HTML becomes when it is drawn or saved: `seal/`, `look/`, `copy/` for others and its `words/`
  src/terminals/    the terminals, each with the person's shell
  src/records/      all that is kept. `Records` is the only way to it, and each folder adds its functions
    database/       the one that keeps them, its tables in `schema.sql`, the `changes/`, and `update/` from one version to the next
    places/         workspaces and their projects, and where a record is
    people/         who writes, and `saving/` when
    content/        items, folders, links and their `order/`. `item/formats/` has a folder for each kind of item
    home/           announcements, pins and reminders
    code/           codebases, and the reviews of a pull request
    tracker/        `board/`, `sprint/`, and `ticket/` with its criteria, comments, attachments and links
    across/         what is done with several kinds: `deleting/`, `moving/`, `undo/`, `activity/`, `pulse/`, `search/`, and `importing/` the files of an older Strander
  src/notifications/  which reminders are due by the clock of the Mac, which were told, and what the person wants to be told of
  src/code/         what is asked of the codebases that a person linked
    files/          their files, and nothing beside them
    git/            Git in them. `program/` is the one place that starts it
    github/         their pull requests, asked of GitHub. `program/` is the one place that starts `gh`, `review/` sends a review there and
                    `creating/` creates a pull request there. Nothing else is written
  tests/structure.rs  which folder may use which, and which one writes each table
crates/agents/      strander-agents: what AI apps on this Mac may do here, without a window
  src/actions/      the actions, a folder for each kind of thing with what they take and give. `list.rs` names all, `run.rs` leads to them
  src/access/       what the person allowed
  src/apps/         who is connected and what each one does, with `sessions/` and `claims/`
  src/connection/   what one app asks for
  src/door/         the private socket that they come through
  src/agents/       all of it for the person: what they see and what they decide
crates/board/       strander-board: changes to a canvas for an AI app, by the same code as the page's
  src/changes/      what can be asked for
  src/engine/       what runs that code of `src/records/canvas`, `board.js`, which `pnpm board` writes
crates/mcp/         strander-mcp: the helper that an AI app starts, which speaks MCP and passes each action on
  skills/           the skills that it offers, one folder each, built into it
  src/              `server/` speaks with the app, `strander/` with Strander, and `skills/` offers the skills
crates/structure/   strander-structure: what the tests of the structure read the folders with. No build has it
src-tauri/          the app crate: the window and the commands, and as little else as can be
  src/lib.rs        puts the parts together. Each folder beside it uses only the ones below it here
    commands/       the commands, one folder per area: `workspace`, `home`, `content`, `tracker`, `code` and `app`
    notifications/  what there is to be told of in `sources/`, what draws it in `center/`, and what a press on one does in `press.rs`
    system/         what is asked of the Mac for the person
      dialogs/      the dialogs of the system, in which a person chooses what Strander reaches: files, folders and to print
      open/         the one place that hands a file or a page of GitHub to another app
      trash/        the Trash of the Mac, for what is deleted in a codebase
    window/         the windows. `mod.rs` has the one function that creates one, locked
      open_windows.rs  the windows beside each other, and what the page of each is told of the others
      closing/      what it means on a Mac to close the last window, which hides it, and the question before a quit
      menu/         the menu bar of the Mac
      position/     the size and the place of each window, from one launch to the next
    html_pages/     the pages of HTML: `show.rs` has the scheme under which a frame gets one, and `run/` the sealed view in which its code runs
    no_network/     what keeps a view from the network, below its content policy
    logging/        the log's file
    e2e/            what answers for the person and the system while the tests drive the app, in that build alone
    bin/strander-mcp.rs  the helper as a program beside the app, one line around `crates/mcp`
  tests/commands/   the tests of the commands, in the same folders. `every_command/` has what holds for all of them
  tests/structure.rs  that the folders of `src` depend on each other in one direction
  build.rs          every command, by name
  Info.plist        what macOS is told of the app beside what Tauri writes: that it is not to be slowed while its window is hidden
  capabilities/     what the window may call
  icons/            the icon of the app: `icon.svg`, and what `pnpm tauri icon` makes of it for each size
    icon-small.svg  the same without its strands. The sizes 16 and 24 in `icon.icns` and `icon.ico` are made of it
src/                the page
  app/              the window. `start/` begins it, `frame/` puts its parts together, `places/` is what is open in each project, and beside
                    them are its bars, its panels, the contents and the tabs
  features/<name>/  the views of one kind of record
  records/<name>/   what the page knows of one kind of record without a view: `queries/` alone calls the core, and beside it is what is
                    worked out of the answers, what is being written, and the marks and words that every view of it has
  components/       controls that know no record: `controls/` and `lists/` are the plain ones; `links/` says what an address leads to, `markdown/` draws text that anybody wrote, `editor/`
                    writes it, `presentation/` shows it over the whole screen, `terminal/` is the screen of a
                    terminal, `chart/` and `phases/` draw a table, `code/` writes code, `diagram/` draws a diagram in a text, `keymap/` has the keys of
                    everything
  ipc/              the only code that talks to the core; `types/` is generated
  styles/           the tokens and the base styles
```

`README.md` stays short. `docs/your-data.md` tells a person where their files are and how to copy or restore them: a change to that goes there too.

`e2e/` holds the tests that drive the built app. That build is another app, `src-tauri/tauri.e2e.conf.json`, which keeps its
files apart from a person's. Each file there passes alone and in any order. The window of that build stays in front, because a
Mac draws no other, and `src-tauri/src/e2e/unseen.js` gives its page the frames that do not come while another app is in full screen.

`eslint.config.js` and `__tests__/structure.test.ts` hold which part of the page may import which. No two files of a folder have names that differ in
case alone, such as `Board.tsx` and `board.ts`, because a Mac takes one for the other. `file-names.test.ts` checks it.

---

## 3. Conventions

- **A folder is one concept**, of the Rust code: it keeps its own data, and others use it only by what its `mod.rs` gives them. The rest is
  private. At its root stands only what the concept begins with, and what is a concept of its own within it gets a folder there, also when that has
  one file. A file is as long as its one task needs. `mod.rs` is the one form, and Clippy refuses a file beside a folder of the same name.
- **Folders depend in one direction.** `tests/structure.rs` of the app crate, of `crates/core` and of `crates/agents` has the order, and a new folder gets its place
  there. What is lower tells of something by a callback, such as the `Hooks` of the database, and never by naming what is above it.
- **One folder writes a table**, also the rows that others want to have changed in it: they ask it by a function, within the same transaction. The
  structure test of `crates/core` names the one of each table. Where folders and items stand is one order for both, which `content/order` alone writes.
  What is done with several kinds of records is in `records/across`, and may read all of their tables.
- **What differs on a Mac** is in a `macos.rs` beside what stands for it elsewhere, in the folder of its concept. The tests' answers for the person and the
  system are in `src-tauri/src/e2e` alone, which no other build has.
- **A test stands beside** what it proves when that needs no app, and in `tests/` in the same folders as the code when it does. That is Rust: a test of the
  page is in the folder `__tests__` beside what it proves.
- **The page is in layers**, `styles`, `ipc`, `components`, `records`, `features` and `app`, and each imports only itself and those before it. A folder is one concept here too,
  and its `index.ts` is its front door: others import that and nothing behind it, but for its styles within the same folder of a layer. A folder of a layer is imported by its alias, such as `@records/tracker`, and what
  is in the same one by a relative way. No imports go in a circle.
- **A file of the page** has one component or one task, a name in kebab case and at most 200 lines, but for a table of everything of its kind, such as `ipc/commands.ts`.
  Functions are arrow functions, and a component is `export const Name: FC<NameProps>`. What a view does without drawing goes into a hook or a plain function beside it.
  A function has 15 ways through it at most, which `complexity` counts: a part of a view that has its own conditions is a component beside it.
- **A worker has no window**, so nothing that it imports may ask for one, not even another line of the same front door. `structure.test.ts` follows its imports.
- **A rule of the linter** that does not fit is turned off in `eslint.config.js`, with the reason beside it, and in the code for one line at most.
- **A workspace is a tenant.** Every other record is in exactly one, and is reached only through the id of its workspace:
  a record of another workspace is not found. A project has a home page, and so has the workspace itself. From one launch to the
  next the page keeps the widths of the panels, whether the contents and Activity are shown and which parts of the page of a workspace are hidden, and of records their ids
  alone: that of the workspace that a window was in, those of the projects that were open last in each, those of all that has a tab, and that of the
  codebase that is open in each project. The id of a file is its way in its codebase.
- **Personal** is a workspace that everybody has, `Workspace::is_personal`, and that is only theirs. It has documents and
  projects like any other, and cannot be renamed, deleted or shared. The core makes it with the database, and there is never a
  second one. The person sees it as **Home**, the name that `useWorkspaces` gives it, and the core and the AI apps call it Personal. Any other workspace is the same, but could be shared one day. So what is for the person alone is in Personal and nowhere
  else: the scratches and the reminders. Never call what is in no project "personal": that is in the workspace itself, which has its name.
- **Strander starts at Home**, and a workspace is entered from there. To press one always asks in which window it opens, `features/workspaces/open-workspace.tsx`: in this one, in the place of Home,
  or in a new one. One that has a window of its own is gone to without a question. There is no switcher: in the same window the icon of Home at the left of the title bar leads back, and has a dot when a
  reminder is due. For who knows them, ⌃1 leads Home and ⌃2 to ⌃9 to the workspaces in their order, and the search finds one by its name. Neither asks. A workspace begins with its page, and what is open in it stays so while the person is in another one, until they quit.
- **A window of a workspace** is for that one alone, `isAlone`: it has no icon of Home and never shows another workspace. What leads elsewhere from it, such as those keys or a new scratch, leads to the window that
  has it, or opens one. The page tells the core whom its window is for, `note_window`, and `find_window` goes to one. `app/frame/ways/workspace-ways.ts` has all ways between workspaces.
- **The name of the workspace** stands in the title bar, `app/title-bar/workspace-place.tsx`. On its own page it is a title and leads nowhere, and from what is in it a press leads to that page. It is renamed from its menu on Home
  and from the menu of the gear on its page.
- **The page of a workspace**, `features/home/`, stays calm. That of Personal is Home, `personal-page.tsx`, to start a day with, in one column. It has the day, what
  is pinned, a line to write down what comes to mind, the other workspaces, the reminders, the three items that were worked on last, the activity, and every
  project in a list that scrolls by itself, the one opened last first. Any other workspace has `workspace-page.tsx`, which is livelier: its name and the announcements on a cover, the six projects that were opened last
  as cards, what is pinned, what needs the person, how the work goes in tiles and charts, and the last three items. A part with nothing in it is not drawn, and neither
  are the tabs: the page of a workspace has nothing to do with them, and what is open stays open meanwhile. At its left the contents, under the name of the
  workspace, have what is in no project. At its right Activity has the items that were changed last in the whole workspace.
  Both can be hidden. Never add a count, a card or a control that repeats one of the bars.
- **The person hides what they do not want** of that page, in the menu of the gear while it is on screen, "Shown on this page". `records/workspace/parts/` lists the parts and keeps the hidden ones for each
  workspace on this Mac. A new part goes in there. What Home is for, the line to write in, the workspaces and the reminders, always stays, and nothing can be moved.
- **How the work goes** is counted by the core out of what is kept anyway, `records/across/pulse/`, and nobody writes it: what was done on each day of the last 13 weeks, the tickets that were finished, the
  running sprints, how far each project is, and what is late. The page says when each day began, so a day is that of the Mac. Changes are kept for 90 days, so nothing goes further back. What was taken back does not
  count. The person and AI apps are told apart, and never by colour alone. A press on a day shows that day in Activity at the right,
  and never in a panel of its own, `showDay` in `use-panels.ts`, until the person wants all of it or hides that. The list has what Activity always has, so it says that small steps are only counted. It is for the person to see how things stand and never to compare people: add no goal, streak or ranking.
- **What needs the person** on the page of a workspace is what an AI app asks there and the tickets whose day has come. A press leads to it. Everything else that happened is in Activity alone.
- **The cable on the cover** has a strand for each card of the first row, in the colour of its project. It is decoration like that of a document, and is there only where three cards stand beside each other.
- **Activity** has what was done last, `features/activity/`, by the person and by AI apps, and is at the right: on Home that of the whole
  workspace, and in a project that of the project, where it takes turns with the details. What the person did to one thing in a row is one line.
  Each change of an app can be undone there, as long as nothing newer is lost by it, and "Show changes" has the text before and after.
  What an app created is not offered to be undone once somebody else built on it, because their part would go with it.
  When an app takes back what it had created, one line stays that says so and what kind of thing it was, without its name.
- **An announcement** is what everybody should see first, `features/announcements/`: a title and a short text at
  the top of a home page, that of a project or a workspace, until somebody deletes it. Home has none, because nobody else is there. Its ground is a quiet tint of the project's colour. It is made from the "+" of the contents, and nothing is
  drawn where there is none. A page has 6 at most, so that they stay worth reading. Each keeps its author and its time.
- **Whatever is kept in Strander can be pinned** to a home page, `features/pins/`: an item or a tracker, to that of its own project, to that of its workspace, or to
  both. It is above what was opened last, in the order of the pins, and below the announcements. It is pinned and unpinned from any menu of it, and
  its tile has one with the right button. A page has 12 at most. A pin belongs to nobody, so it changes no revision, and it goes with what it is of.
- **AI apps**, such as Claude Code, use Strander through its helper, which is a part of its own: `crates/agents`, `crates/mcp`, two files
  of commands and `features/agents/`. Nothing else depends on it but by `features/agents/work/`, with which a view shows what an app does to its record. A new
  thing that an app can do is an action in `crates/agents`, and never a command. An app can read what the person sees, and do what they can do
  by hand. Left out are deletions, workspaces, the settings, which folders and files Strander reaches, and code, Git and terminals, for which it has its own
  tools. `src-tauri/tests/commands/every_command/agents_in_step.rs` has each command with the action that does the same, or why there is none, and a new command fails
  there until somebody says it. An app says whether it means a project or the workspace itself, because the oldest workspaces
  have the id of their first project. It deletes nothing but what it made itself, by undoing
  that. It undoes its own changes alone, and none that somebody built on since. It names the revision that it read, so it never writes over what is newer. Of code it is only told where it is.
- **An app and Personal**: to allow an app opens every workspace to it but Personal, which the person opens to each app by itself, `uses_personal` in `access/`.
  An action of an app without it gets `Records::without_personal`, which knows nothing of Personal, so no action has to think of it. What is asked of Personal by its id is answered as if it were not
  there, and a list says that it is left out. `crates/mcp/tests/connection/personal_workspace.rs` asks every action for every id there is in it: a new action goes into that test.
- **An app knows its project from the start**, `actions/beginning/`: the helper says in which folder the app was started, and Strander answers with the
  project of that codebase, also for a worktree of it, and an overview: its goal, what is announced, the trackers, what is under way and next, and what is written.
  It is paid for in every session, so all that the helper says stays below the 4,096 characters that Claude Code takes, and it says what was left out. When
  no project has the folder, or several have it, the app is told that and nothing of a project. `get_context` is what the person has on screen, which can be another project.
  The first 512 characters say when to look in Strander, because Codex counts on no more of them. What only one kind of action needs stands with that action.
- **An app and a pull request**: it reads the one that the person has on screen and no other, `actions/pull_requests/`, and drafts comments in the review of the
  person, under its own name. It says nothing on GitHub: only the person sends a review, says what it comes to and writes its summary. A draft that GitHub would
  refuse is refused at once, because it would keep the whole review from being sent.
- **What an app does is what it said to Strander**, and Strander never looks into another program or its settings. It is at work, asks, or finished
  because it said so, and is quiet when nothing was heard of it for two minutes. Marks of what it wrote stay while it is at work.
- **Several agents** of one app can work at once, by a connection each or by one that they share, where each gives its name with every action:
  what "Claude Code (Tester)" did is under that name. One takes a ticket before it works on it, and only one gets it, `claims/`. Who has what is
  kept nowhere: it ends with the connection, and the column stays. A tracker is read whole, in parts that say what is left, or only what changed.
- **A skill** is a folder in `crates/mcp/skills` with a `SKILL.md`, which tells an AI app how to do one kind of work with the actions. It is built
  into the helper, so it is always the one of this Strander. A test fails when it names an action or a field that is not there. An app that knows
  no skills gets the same texts from `read_guide`, the one tool that the helper answers by itself: it says nothing of the person, so no approval is needed. These are Strander's own.
  A feature that an app has to know how to use brings its guide with it, in the skill of its area rather than in a new one.
- **A reminder** is one line of text with a day, for the person alone, so it is in Personal. The "+" of the contents makes one from anywhere. It can have a time. The core
  keeps the day as it was chosen, and the page says what is today, by the clock of the Mac. One that is late stays until
  it is done, put off or deleted, and one that is done stays in sight for the rest of the day.
- **A reminder notifies** at its time, and at 9:00 when it has none, `crates/core/src/notifications/`. Strander has to be open for it, which it is on a Mac after its window was closed. What came due while it was not, or while
  the Mac slept, is told once at the next look, and several at once are one notification. A time that was over already when it was set is told by nobody. What was told is kept on this Mac,
  `notifications.json`, and not in the records. The core notifies and never a page, so several windows say it once. "Done" and "In 1 hour" are on it.
- **An AI app that waits** for the person, because it asks to be allowed or asks something, notifies when no window of Strander is in front. When macOS does not let Strander notify, the icon in the Dock bounces once.
- **macOS asks whether Strander may notify** when there is something for it: once the first reminder is set, an app waits, or the person turns one of the two on in the menu of the gear. Where it refused, that menu, Home
  and the dialog of a new reminder say so. Only an app that is signed as a whole can notify, so every build is, at least by itself, `signingIdentity` in `tauri.conf.json`. What is started outside of
  a bundle, as by `pnpm tauri dev`, has no notifications, and no control for them.
- **What a notification leads to** reaches the page with the news of its window, `shows` in `window/open_windows.rs`, once. A new kind goes into `Shown` there and into `use-shown.ts` of `app/frame/model/`.
- **Several projects are open at once**, as tabs of one window, `app/tabs/project-tabs.tsx`, which are in sight in a
  project, from the second one on.
  The page of the workspace has no tab: its name in the title bar leads there. `app/places/use-places.ts` holds what is open in each, so that a person comes back to where they left it. The
  title bar names the project on screen, and its menu leads to the open ones, to the last ones and to all.
- **The page has one side or two**, beside each other, and never one above the other: `app/places/sides.ts` says what each one has, without a view, and `app/frame/side/` draws them alike. A tab
  goes to the other side from its menu or by a drag to the right half, and a side whose last tab goes closes. Whatever has a tab can be on either side, and the same thing on both. Every project has
  its own two, in the first of which its home page stays. Home covers both, because it has no tabs. The share of each is the person's, on this Mac. A launch opens both again.
- **One side is the one in use**: where the person pressed, typed or came to with the keys. Its tab is marked. What is opened goes there, or to where it is in sight already, and so do ⌘W, Back, the details, the way in the
  status bar, the codebase at the left and what AI apps are told is on screen. A new kind of tab says what it shows by `viewOf` of its id, and never by what is on screen, so that it can be on both sides.
- **One text on both sides is one draft.** The views of an item, a ticket or a file share what is typed and what is saved, and what is typed in one is in the other at once, where the cursor stays. A draft ends when the last
  view of it does, `show` in `records/saving/`. `components/editor/elsewhere/` puts it into the other view of a text, and `components/code/editor/` has a second view of the same file, with the same steps to undo.
- **The keymap** is the person's own, `components/keymap/`. `actions.ts` lists everything that keys do, with the keys of IntelliJ on a Mac wherever it has the
  same action: a new action takes those too. What Strander had before stays as the second keys where nothing else needs them. The person sees and changes them under
  "Keyboard shortcuts…" in the menu of the gear, `features/keymap/`. Only what they changed is kept, on this Mac. Keys that another action has in the same place are never taken in
  silence: Strander names it and asks. What sends something away or loses it, such as Push, gets no keys by itself unless a question comes first.
- **Nothing else names keys.** A view says what it does for an action with `useKeys`, and an element names the place it is with `data-keys`, such as `code` or `canvas`: the innermost
  place comes first, and then what the keys do everywhere. A button, a menu and a tooltip name the action, `keysOf`, so they always show the keys of the person. What no person can change,
  such as Return in a list, is `fixed` in `actions.ts` or `fixedKeys` in a menu. The keys that this file names are the ones from the start.
- **Several windows** can be open, `window/open_windows.rs` and `records/window/`. "Open in new window" is in the menu of a project, a tab, a tracker and a codebase, and ⇧F4 does it
  for what is on screen. Each is a whole Strander with its own tabs, panels, way back and terminals, over the same records. Where it begins stands in the address of its page,
  `app/start/window-start.ts`. New ways to open a record get this entry too.
- **The next launch opens every window again** that was open at the end, each in its place, and none that the person closed. `window/open_windows.rs` keeps which, `windows.json`, and the page of each what is open in it,
  `components/window-storage/`: its projects, tabs, sides and panels, under the label of the window. What only one window should remember goes there, and what holds for the Mac, such as the theme, under a plain key. Among several windows each
  comes back with what was on its screen. One alone begins with Home, and has its tabs. One that was for a workspace alone is so again. What is gone by then is left out. Terminals, the way back and what ran do not come back.
- **What one window changes, the others read again.** `call` in `src/ipc/commands.ts` tells them after each command that changes a record: a new command whose name does not say
  that it only looks needs nothing for it, and one that changes nothing goes into `quiet` there. What is typed in one is never written over by another: a save names its revision, as everywhere.
- **To close one of several windows ends it**, once everything in it is saved, `app/start/closing-window.tsx`. Strander asks first when something would be lost: what could not be saved, a comment that was not
  sent, or a program in one of its terminals. A new thing that a page alone holds is asked for there.
- **⌘W** closes the tab on screen or the terminal, and the window where no tab is open. With two sides it closes the one in use when that has no tab open. The menu bar has ⇧⌘W for the window, `src-tauri/src/window/menu`, because the page hears of ⌘W first.
- **Back and forward** lead through the places that the person was at, `app/places/history.ts`: whatever has a tab, a home page, and another line of a file that the search led to. ⌘[ and ⌘]
  do it everywhere, also in code, and so do the arrows in the title bar, which the person can take out in the menu of the gear. `use-places.ts` adds a
  place by itself however somebody got there, so a new way to open something needs nothing for it. A closed tab opens again, and a page is scrolled as it was. What was deleted
  is passed by: a new kind of tab says in `is-gone.ts` of `app/frame/shown/` when it is gone. The way ends with the launch, and each workspace has its own.
- **To close the last window ends nothing on a Mac**, `window/closing/last_window`: the window is hidden with its page, so the terminals, the agents and what is open go on. A click on
  the icon in the Dock brings it back as it was, also to full screen, and only Quit ends the app. A page that nobody sees is never put to sleep by the system, because a program whose terminal nobody
  reads waits. Elsewhere there is no Dock, so the app ends with its last window.
- **What leads to another project asks first**, `openElsewhere` in `app/frame/ways/item-ways.ts`: a link, a live part, what was found, a pin and what an app does. Whoever names a project itself, in the title
  bar, its tab or a list of projects, is not asked, nor is whoever goes back or forward, or is on Home, which is the page of all projects.
- **A tracker** is where the work of a project is planned and followed, `features/trackers/`, as in Jira. A project can have
  several, each with its key, such as `PAY`, which no other of the workspace has and which never changes. It is a simple
  board, or Scrum with a backlog and sprints: `usesSprints`, which a person turns on and off without losing anything.
- **Trackers have a panel of their own** at the left, apart from the plans and the documents. Everything that is open is in one
  row of tabs for each side of the page, whatever it is, so that it stays in sight. A tracker is never in the contents,
  and the project's home page only leads to it. `app/spaces/trackers/` has what each part of the window shows of them.
- **An icon at the left changes the panel beside it, and nothing else.** What is open stays open until the person opens
  something else, and to open something leaves the panel as it is.
- **Icons have the sizes of IntelliJ.** The bars around the panels have those of 20, `LargeIcon`, in buttons of 30, and at the
  sides 40 from one to the next. Everything within a panel has those of 16, `Icon`, in buttons of 26.
- **Spaces are the same everywhere.** Between an icon and its words there are 6 in a control, a tab and a tree, 8 in a list and
  a menu, and 12 after the mark of a project. The rows of every tree are 24 high, and 16 further in for each level. What stands
  in a panel begins where its title does. The pages of a project are one column of 680. What creates something in a list is a
  "+" at the end of its title.
- **An item of a tracker is a ticket in code**, so that nobody takes it for an item of the contents. It is a story, a task, a
  bug, an epic, which has others, or a subtask, which is in one. All of them are in one table with one number each, such
  as `PAY-12`. The core says what goes together, `records/tracker/ticket/`: an epic is in no sprint and in no other epic.
  A criterion and a comment are records of their own, a comment with its author, so that several people can write at once
  one day. There is nobody to assign one to yet.
- **An attachment** is Strander's own copy of a file that the person chose, `records/tracker/ticket/attachment/`. The database has its name and
  size, and the folder `attachments` beside it the bytes, under the id alone, so no name is ever a path there. A copy is complete before
  the database knows of it. It is removed once the database has forgotten it, by way of the table `deleted_files`, which a trigger fills
  however an attachment is deleted. A file is never removed because the database does not know it: an older database that somebody put
  back would lose its files. A click opens one, or saves a copy when `can_open` says that its kind is never opened. A backup of
  `strander.db` alone is without them, and the copy from before an update is too.
- **Tickets have one order**, that of the person, over the whole tracker. The board, a sprint and the backlog each show
  a part of it. A drop names the ticket that comes behind, in the whole order, and only the core gives places.
- **A lane of a board** is an epic, a priority or a label. A card that is dropped into another lane gets what that one
  stands for. A lane with nothing in it is not drawn. `records/tracker/work/` has all of these questions, without a view.
- **One sprint runs at a time.** What is not done at its end goes to the backlog or to the next one, as the person says, and
  the sprint keeps how many were done.
- **A ticket is dragged by pointer events**, `features/trackers/drag/`, as a block of a text is. What the pointer does, ⌥⌘ with
  an arrow and the menu of a card do too.
- **A ticket is open beside its board** or in a tab, `features/trackers/ticket/`, with one body for both. Its title and its description
  save themselves, `records/tracker/ticket-writings.ts`. Everything else is saved with each choice, and is on screen before the core
  answers.
- **A new project is made in the workspace**, never from inside a project: from Home, or from the page with all projects. The
  "+" of the contents, which ⌘N opens too, offers what can be created in what is open. Outside of Personal it has that under the name of the
  place, and below it, under "In Home", a scratch and a reminder. The title bar has none.
- **Every list can be long, and a person may see only a part of it.** A workspace can be a whole organisation, with
  hundreds of projects. So the contents, a menu and a project's home page show the few that the person needs now and lead
  to a page with all, `components/lists/list-page/`, which is searched by typing. A list on Home that has them all keeps its
  height and draws the rows in sight alone. A choice among records is searched too. The
  projects are never listed in the contents. These have every item of what is open, because a person looks for one where
  they put it, and draw the rows in sight alone. Show and count only what the core gave.
  There are no teams, roles or permissions yet: add no control or empty place for them.
- **Always in sight is what a person uses often.** What is done seldom to an item, such as to delete it, is
  in the `MoreMenu` of its page. What is about the open project is in the menu of the gear, as is what the page of a workspace shows, and
  nowhere else: no page, list or tab offers to edit or to delete a project. Most people of an organisation will only read
  one, so its page has to make sense without. Before a project is deleted, the person types its name.
- **A panel at a side is as wide as the person makes it**, with `components/controls/resize-handle/`, by the pointer or the keys.
- **The order of tabs is the person's own.** `components/controls/tab-order/` gives it to every row of tabs, so that all of them
  move alike: with the pointer, where a line shows the spot, with ⌥⌘← and ⌥⌘→ on a tab, and from the menu of a tab. What a
  drop would not change is not offered. A new row of tabs takes it too. The tab of a project's home page stays the first.
  All of them keep their order at the next launch.
- **Before something is deleted**, Strander says what goes, and then "This can’t be undone.", in these words each time. What goes to the Trash of the Mac can be put back, and says that.
- **The terminal** is at the bottom of the window, where it takes turns with Git, under everything between the strips, as in IntelliJ. ⌥F12 or its switch
  shows it, and ⌥F12 in it hides it. `records/terminal/terminals.ts` holds the terminals above every view: what runs in
  one goes on while they are hidden, in another project and in another workspace. Each one runs the person's own login
  shell, in the folder of the codebase that is open in the project on screen, and else in their home folder. A terminal closes when its shell ends, and the last one takes the panel with it. Its
  name is the person's to change, from the menu of its tab or with ⇧F6 on it, and a program never changes it. Strander asks
  before it ends a program: in the window when a tab is closed, and in a dialog of the system at every quit on a Mac, `window/closing/quit`, which names what runs. A shell that waits at its prompt ends without a question. To close the last window ends none, and one of several ends its own. No launch opens one, so the page does not keep whether they are shown.
- **A codebase** is a folder with code on this Mac that a person linked to a project, `records/code/codebase/`. A project can have
  several, and two projects the same one. Strander keeps the path alone: what is in the folder is not its own, so to
  unlink one or to delete its project leaves every file. The panel "Code" at the left takes turns with the contents, and
  shows one codebase at a time, chosen at its top. It is there in a project alone.
- **A folder of a codebase with nothing but another folder in it** is one row with that one, `docs/api`, and a package below
  `src/main/java` and its like is written `com.acme.shop`. The core says what is one, `code/files/listing/`, with every list. Each
  folder of such a row is open by itself, so that nothing closes when a file is put between them.
- **A new file or folder of a codebase** is made from the menu of a row in the panel "Code", of the space below the rows, which means the codebase itself, or from the "+" at its top, `code/files/creating/` and
  `NewCode` in `features/code/dialogs/new-code.tsx`. On a file it goes beside that one. A name with slashes makes the folders on its way too. A new file is empty and opens at once, with the cursor in it.
- **To rename or delete what is in a codebase** is in the menu of its row in the panel "Code", with ⇧F6 and ⌘⌫, and ⌫ or ⌦ alone delete too. To move it to another folder is not there yet. A new name never takes the place
  of anything, `code/files/renaming/`, and changes no text that names the old one, which the dialog says. The open tabs go along with it. What is typed is saved before either, and where it cannot be, nothing is done.
  What is deleted goes to the Trash of the Mac, `system/trash`, after a question that names it and that Return answers, and its tabs close. So this is the one deletion that does not say "This can’t be undone."
- **Several rows of the panel "Code"** are selected with ⌘, ⇧ and the arrows, as in Finder, and are deleted at once. A press alone opens a file or a folder, and with ⌘ or ⇧ it only selects.
  When the file on screen changes, that one is selected. After a deletion the next row has the focus, so the keys go on.
- **A file of a codebase** has a tab in the row of the items, under an id of `records/codebase/places.ts`. `records/codebase/code-files/` holds the
  open ones above every view, with their editor, so that the cursor and what can be undone stay. A file saves itself, once
  the person rests, when they leave it, and with ⌘S. Other programs write the same files: what is on screen is read again
  every two seconds, and follows the disk while nothing is typed in it. Otherwise the person chooses which text stays, and
  neither is written over before. A save names the state that it was typed on, and the core refuses it on any other.
- **Which codebase a file belongs to** stands on its tab, `index.ts · api`, once the project has several, and never where there is only one. Above every
  file, also above what was changed in one, is the way to it from its codebase, `features/code/file/file-path.tsx`. Both name the codebase of that file, which need not be the open one.
- **A link to a file of the code** is an ordinary link of Markdown in a plan, a document or a scratch, `strander://code/shop/src/Price.java`: the name of the folder
  of a codebase of the project, and the way in it, percent-encoded, `components/links/file-links.ts`. So other programs show it as a link, it says what it leads to, and it
  holds when a codebase is linked again. Nothing of the file is kept. A press on it, or ⌥⏎ in it, opens the
  tab of the file. When the file is gone, or no such codebase is linked, the link says so: it is looked for every five seconds while the item is on screen. An app writes one itself, and `get_context` says what it starts with.
- **A link to lines of a file** ends with them, `#L18-L23`, and `?at=` names the commit in which they were counted, by its whole hash. As a live part it shows these lines where they are by now:
  `components/code/preview/follow-lines.ts` compares the file of that commit with the one on the disk, and `features/live/file/live-lines.tsx` says when they changed since, and how. "The text is still right" names
  the last commit instead, so it is there only once the file is committed. "Copy link to these lines" in the menu of a file makes one, with the commit only where that has the same text. Without a
  commit, or with one that is not there, the lines with these numbers are shown.
- **A link to what is in Strander** is one too: `strander://item/`, `tracker/`, `ticket/` or `project/` and the id, `components/links/record-links.ts`. Its words are the name
  that it had when it was linked, and stay. When it has another one by now, or is gone, the link says so. It is looked up in the workspace of the text alone, `look_up_record`.
- **A live part** is a link to what is in Strander or to a file that stands alone in its paragraph, at the top of a text or in a step of a walkthrough, `components/links/live.ts`: it is drawn as what it leads
  to, as that is now, `features/live/`. In a sentence, a list or a quote it is a link. It stands in a box, so that nobody takes what it shows for the text
  around it. Its name opens what it leads to, and a press anywhere else on it its menu, `components/editor/links/link-menu.tsx`: to open it, to change or copy the link, and to show it as a preview, a compact card,
  `?as=card`, or a link, `?as=link`. A link in a sentence has the same menu behind the small mark after it, and shows below the sentence what is chosen there. ⇧F10 opens either. In a part no link acts and no other part is drawn, so that two documents can lead to each other. Only the text
  of a plan, a document or a scratch has them, also while it is presented. A new kind of record goes into `record-links.ts`, `live-record.tsx` and `rowOf` in `link-picker/row.ts`.
- **What a live part of a tracker shows** is chosen by the person in the same menu and stands in the address, `?show=open`, `features/live/record/tracker-parts.ts`. Without it the card is
  in short, and so is one whose view nobody knows. Another kind that gets views says them the same way.
- **The look of a document**: its name and its headings are in Bricolage Grotesque, `--font-display`, and everything else in the window is in Inter. Whoever draws a text gives it
  the size of its headings, `--heading-size`, so a panel, a comment and a card keep small ones. Two things are off until the person turns them on: the texture of smooth
  paper, `--ground-document`, and the cable. The menu of the gear has the default of each, for all plans, documents and scratches on this Mac. The menu of one has them under "Look", for it alone: `Look` in
  `records/content/item/` keeps only what was chosen, and the rest goes along with the default. An AI app neither reads nor changes it.
- **The width of a document** is a part of its look: normal, which is the one from the start, wide, or all of its place, `--column` in `item-page.module.css`. No text gets wider than its place, so beside another side of
  the page all three can be the same. A copy for others and a presentation have their own width.
- **The cable** down the side of a document has a strand for each live part, in the colour of its kind, which leaves it where that part stands, `features/items/cable/`. `strands.ts` works out
  the way of each one. It is decoration: it says nothing that the text does not, no screen reader reads it, and it is not there where the page is narrow.
- **A copy for others**, `features/copies/`, is made of a document with "Save a copy…" in its menu: a web page in one file, Markdown, or what the dialog of the system to print makes a PDF
  of. The view shows the copy as others get it, on light ground in either theme, `showOnPaper`. What it shows of Strander is in it as it is now, with the day, and never changes after that.
  The person sees a list of these first and takes out what others should not see. Code is out until they say so. How high a page of HTML is there, they say too: it is sealed, so Strander cannot see where it ends. A web page is what the window drew, `snapshot.ts`, with the rules of
  style that it needs, so a new live part is in it by itself. In Markdown it is written out, `markdown.ts`: a new one needs its words there. A page of HTML has one kind of copy, the page itself.
- **Every link is chosen in one place**, `features/search/link-picker/`, from "/" and with ⌘K in a text: it finds what was written in the whole workspace, what is in the same project first, then
  the files of its codebases, and takes an address of the web. On an empty line it makes a live part, and else a link. A link that is pasted alone does the same. Where a text cannot lead to what is in Strander, such as in a ticket, ⌘K asks for an address.
- **The search** is one window, `features/search/`, over what was written in Strander and over the code. ⇧ pressed twice, or its button in the
  title bar, looks for everything and shows a few of each kind, with a row that leads to all of it. In a project it looks in that one, on Home in the
  whole workspace, and it says so at its foot. It never looks into another workspace, but leads to one by its name: with nothing typed the first ones stand there with their keys, and ⌘↩ opens one in a new window. `kinds.ts` has the kinds: a new one is a line there and a group in `use-groups.ts`.
  What is quick to find stands first, so that a row never moves once it is there, and Return waits for what is above it.
- **What was written** is found by all of its words, in any order: the names first, `records/across/search/`. An AI app searches with the same code. A new
  field that holds no words, such as a colour of a card, goes into `NO_WORDS` there.
- **The search in code** is a part of it: ⇧⌘O finds a file by its name, also by the starts of its words,
  `pca` for `PriceCache`, and ⇧⌘F finds a text and shows the lines around it. It looks in the codebase that is open. `code/files/searching/` reads
  the disk for each search and keeps nothing. It opens four files at once and no more, because macOS gets slower with each thread beyond. It leaves out what the
  `.gitignore` files name, links, and what cannot be opened here. The page asks for one search at a time, and of what is typed meanwhile only for the last.
  It gives the first 200 lines or 100 files and says when there is more. Capitals are not told apart, and a text is no pattern.
- **Git** is the person's own, `strander_core::code::git`, with their settings and keys, so it does here what it does in a terminal. It
  is there when Git's own folder is right in the folder of a codebase, and a repository around it is not taken. The row under the
  name of the codebase has the branch, pull and push, and counts what was changed. The panel "Commit", the third at the left,
  has the changed files below their groups, with the tools of IntelliJ above them, and the message. Only "Rollback" there loses a change, for the
  files that are selected and after a question. Strander never forces a push and never leaves a merge half done: a pull with a merge
  conflict is aborted. A new kind of task follows that. The page uses Git’s own terms, such as HEAD, remote, upstream and merge conflict.
- **What was changed** is read every two seconds while the code, the commit or a file is on screen, and less often where Git is slow.
  `records/git/changes.ts` gives each kind its colour, `--git-*`, with a word beside it where there is room. What Git ignores has one
  too, and a folder that is ignored as a whole is one entry, which Git does not look into. A commit has the
  files that the person chose, whole, as the disk has them: the ones that Git knows unless they say no, and a new one only when
  they say so. What else is staged stays so. What is typed is saved before Git takes the files.
- **A task of Git** goes through `useGitTasks`, one after another for each codebase, so that its end and its failure are the same in every
  view. Strander knows a failure by Git's English words, `REASONS` in `code/git/failure.rs`. One that it does not know is told with these.
- **The commits** are in the panel "Git" at the bottom, `features/git/history/`, which takes turns with the terminal: the branches,
  the commits of the chosen one or of all, and what the chosen commit changed. A press on a branch only chooses what is listed, and never checks
  it out. `code/git/commits/` gives the commits in parts of 200, in Git's own order, because any other order reads the whole history first. They
  are read again once a branch moves, and not every two seconds. A search goes through the messages, and a start of a hash finds its commit. A
  merge is compared with its first parent.
- **The graph** beside the commits says what leads to what, `features/git/history/graph.ts`, in the page alone and out of the commits that are listed. A line keeps
  its lane until the commit that it leads to, and twelve lanes are drawn at most. Its colours, `--graph-*`, only tell the lines apart. It is not there while a person looks for a message, a hash
  or an author, because what leads to what is not among those then. The menu of a commit starts a branch there, which is checked out, and lists the commits of its author.
- **The worktrees** take turns with the commits in the panel "Git", `code/git/worktrees/` and `features/git/worktrees/`, because agents work in them. Each row
  has what is checked out, its folder, its last commit and how many files are changed. That a worktree exists is read in the linked folder. What
  is in the others is read only once the person allowed it, for each codebase, `reads_worktrees`, and this can be taken back in the menu of the panel.
  Only the rows in sight are read, every ten seconds, and the chosen one every two. A file that was changed there has a tab, named by the folder of the worktree.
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
- **An item of a tracker and a pull request** are linked by the person, on the page of the pull request, one to several either way. The link keeps the
  repository and the number, `ticket_pull_requests`, and never what the pull request comes to: that is asked of GitHub while the tracker is on
  screen, `records/pull-request/linked.ts`, for the newest 100 of a codebase. A card shows it on a line of its own, which opens the pull request. What cannot be asked
  leaves the number alone, and one of a repository that the codebase does not lead to any more cannot be opened. An app reads the links with
  the ticket, and makes and removes them too, each with a line in Activity. It gives the number, and only for a repository that the person turned on for a
  codebase of the project. It is told nothing of GitHub by it, not even whether there is such a pull request.
- **What stands under a line** of a diff, `components/code/diff/line-notes.ts`, is drawn by the view that has it, and the other side gets the same
  room, so that the same lines stay at the same height.
- **GitHub is asked once a minute** while the panel, a pull request or a tracker with a linked one is on screen, by "Refresh", and once after a push, because it answers each person only so often. What was
  read last stays when it cannot be asked, with the reason. A list, a talk or files that are longer than what was read say so.
- **The menu of code**, `components/code/menu/`, opens with the right button and with ⇧F10, in a file and on both sides of a diff, in the place of the Mac's own. It has what the editor does
  by keys already, and what is about the line only where it applies: a new action goes into `menu-of-code.tsx` or `diff-view.tsx`. The press puts the cursor there, unless it is on what is selected. "Paste" is the
  web view's own command, so macOS asks once more, with a "Paste" of its own, before the page gets what another app copied. That stays: no command gives the page the clipboard.
- **What a commit changed in a file** has a tab too, named by the short hash, with the file before the commit and after it. A commit never
  changes, so it is read once.
- **One change is put back** where it is seen: from the mark beside its lines in the editor, which shows what stood there, with the arrow between the
  sides of a diff, and with ⌥⌘Z at the cursor. Nobody is asked, because it is a step of the text that ⌘Z takes back. So the tab "changes" has no
  text of its own: it is the open file of `records/codebase/code-files/`, which ends with the last of its two tabs, and a save that another program came before is refused as
  everywhere. `components/code/changes/rollback.ts` works out the lines. A diff of a commit, a worktree or a pull request offers none.
- **Blame** is shown beside the numbers of the lines once the person turns it on for a file, with the right button there or in its menu, until its tab is closed. Git is asked about
  the last commit alone, `code/git/blame/`, and only once for each. The page finds the lines of it in what is typed by now, so a line that was changed has no name. A press on
  one shows its commit in the panel "Git".
- **What changed in a file** has a tab of its own, "changes", with both states beside each other, and marks beside the lines in the editor.
  Both are `@codemirror/merge`, which gives up exactness on a large text before it holds the window.
- **Code keeps what the file has**: its line ends, its byte order mark and its rights. A file with more than one kind of line end is
  only read, and so is a locked one. What is no text in UTF-8, or larger than 2 MB, is not opened.
- **The editor of code** is CodeMirror, in `components/code/`. It has the colours of a language, search, folding and what
  every editor has. It completes nothing, and runs and debugs nothing: that stays with the person's own IDE. "Open with" in the menu
  of a file leads there: to an app that the person chooses, once the file is saved, and to the line of the cursor in those that `system/open/app` knows how to tell. Its colours
  are `--code-*`. `languages.ts` there says which language a file is in, and `languages.test.ts` proves each one under a
  frozen prototype, as in the app: one that fails there has no colours. What CodeMirror has not, such as Terraform, is
  in `own-languages.ts`. The icons of files are those of the Material Icon Theme, which the build puts beside the page.
- **The page asks for what a terminal wrote**, `read_terminal`, and asks again once it has drawn it. So a program that writes
  without end waits for the page, and nothing piles up. What is typed is sent one command after another, because two at
  once can come in either order.
- **Where records are kept.** `strander_core::records::Records` is the only way to them. Its functions are what a service
  would offer: async, with the id of a new record from the caller and the revision that a change was made on. Today a
  database is behind them. A service takes its place there, and neither a command nor the page changes for it. Give
  every new kind of record the same shape.
- **A folder** is made by a person, in a project or in a workspace itself, and can be in another one. An item and a folder
  each name the one they are in, or null for the top level: that is the whole structure. The kind of an item is never told
  by where it is, but by its icon, and Strander makes no folder. Two folders beside each other never have the same name. A
  move changes no revision, so it never stands in the way of what is being written. A deleted folder leaves what was in it
  where the folder was. A scratch is in no folder.
- **To another project or workspace** an item or a folder with all that is in it goes by "Move to…", `features/folders/move-to/` and
  `records/across/moving/`. It loses what holds within one place alone, its links to what stays and the pins there, and the dialog says so first, and also when AI apps can
  see it from then on. What was done to it goes along. A scratch stays in Personal, and a whole project cannot be moved yet.
- **The order is the person's own.** Folders and items stand between each other by their `place`, the lowest first. What is
  new stands last. A move names what it goes before, `beforeId`, or null for the end, and only the core gives places.
  `sort_folder` puts one level in order by name, folders first, once: nothing keeps it so. Scratches have an order among
  themselves.
- **A row of the contents is dragged** with the pointer or the keys, by `app/contents/tree/use-row-drag.tsx`: into a folder, or between two
  rows, where a line shows the spot. `row-layout.ts` says which part of a row is which. What a drop would not change is not
  offered.
- **One menu for a row**, `app/contents/menu/`, opens with the right button, with ⇧F10 and from the row's button. It shows
  the keys of each action, and `contents-actions.ts` acts on them. An action that is new for a row goes into both. The right
  button opens a `ContextMenu` of `components/controls/menu/`, for any other view too.
- **An item** is a plan, a document, a canvas, a page of HTML or a scratch. It is in one project, or in the workspace itself, where the id of the
  project is null: `ItemKind::is_in` says which kinds each of the two has. Each kind has one format, `Content` in
  `records/content/item/`, so that all of a kind look the same: a plan has the same sections in the same order, also the empty
  ones, and a document is one text. A canvas has its cards and lines, and a page is one text of HTML. The core says of each section whether it is written, so that whoever reads an item is
  told the same. A new kind is a variant there, with its words in `records/item/kind/kind-words.ts`.
- **A canvas** is a board without edges, `features/canvas/`, and looks and works as one of Obsidian does. Its nodes are cards
  with a text, sheets, cards that show another item as it is now, groups, and shapes of a diagram; its edges are lines between two of them. The last
  node is drawn above the others. What lies wholly in a group moves with it, and nothing else says that it is in one.
  `records/content/item/formats/canvas/` has the format and its limits. It says everything that JSON Canvas 1.0 can say of these, so that one
  can be written as the other: the six colours are "1" to "6" in their order, and an `item` node is a `file` node. It has
  no web pages and no images. A shape, a sheet and the background have no place in JSON Canvas. `background` says whether the
  board has its dots, for each canvas, and everything falls onto the same places without them.
- **A page of HTML**, `features/pages/`, is made and changed by AI apps, and the person can bring one in that was made elsewhere, with "New page from HTML file…": it is one text of UTF-8 under the name
  of its file, which Strander reads once and knows nothing of afterwards. What such a page loads from the web is not shown. The person sees one finished thing and never its
  code, until they choose "Show file" in the menu of the page: there it can be written in too, with the editor of code, and saves itself like any other item. A page has no other way to be written in. It is an item like any other: with a folder, a pin, a place in the search, a line in Activity where a
  change can be undone, and a card in a document or on a canvas, where it is a picture of itself. The core gives it the tokens and the typefaces of Strander, `html_pages/look/page.css`, so
  that one without a style looks like a document, in either theme and in the colour of its project. `page-fonts.test.ts` compares the typefaces with those of the app.
- **The code of a page** runs only in its tab, once the person presses "Run", `features/pages/tab/running-page.tsx`, and until they press "Stop" or leave it. Everywhere else, and before, the page is its still
  picture, which has to say something by itself. It runs in a view of its own that the system draws above the window, `src-tauri/src/html_pages/run`, so the page of the app hides it while a menu or a dialog is above that place.
  One page runs at a time in each window, also with two sides, and nothing of it is kept.
- **A sheet** on a canvas, whose type is still `page`, is one of paper with a text as long as a document's, in the same editor with all that it has: the
  handles, the screen breaks and the presentation too. What the editor learns for a document, a sheet has by that. It gets
  higher with its text, and the board goes along with the cursor. A sheet is on light or on dark paper, `data-paper`,
  which gives the tokens other colours in `base.css`, so nothing that is drawn on one knows it. It stays so in either theme of the app.
  `paper.png` is the grain, light and dark specks that show the ground through, and joins itself on every side.
- **A diagram** on a canvas is shapes and lines, so that a person can go on with it. A shape says what it is, such as a
  decision, a class or a table, and never how it looks: `shapes.ts` has its one form and the size that it needs. The end of
  a line says how two of them are related. `layout.ts` gives a diagram its places, with dagre: "Tidy up" for what is on the
  board, and always for a diagram that was read of a text. A line then has `bends`, which lead it around what is between,
  and loses them when one of its ends moves away alone. The layout runs in the page, so it leaves out the longest lines of
  a diagram that would hold the window.
- **A text becomes a diagram** in `records/canvas/mermaid/`, when it is pasted or typed under "Diagram from text…". It is
  Mermaid, because every AI writes it: flowcharts, classes, tables and states. The parser is Strander's own and takes what a
  diagram says, not its styles, its settings or its links. A text that it cannot read is refused with the number of the
  line. A new kind of diagram is a file there.
- **A sequence** has an order of its own and is no graph, so it is not made of shapes: `components/diagram/` draws it, and a canvas has it in a card.
- **A diagram in a text** is a block of code in the language `mermaid`, which other programs draw too. `Markdown` and the editor draw every kind that a canvas reads, with the same parser, shapes and
  layout: `graph-picture.tsx` of the canvas makes a picture of it, which `app/start/app.tsx` gives to the components by `GraphContext`, because these know no feature. While the cursor is in it, its code stands below. It is smaller than on a
  canvas, at most 100 parts, and each is drawn by itself after the text, so that no text holds the window. What cannot be drawn is shown as code, with the reason.
- **The tools of a canvas** are in `features/canvas/controls/tools.tsx`: to select, the hand, and what makes a card, a sheet, a shape, a group or a line, with
  the action that takes each, whose key is that of most whiteboards. Its button and its tooltip follow from there. A tool that makes something
  gives way to "Select" once it did. The hand is there while the space bar is held too. A key alone acts while the focus is
  on the board or in one of its bars, and never in a text.
- **What the board does** is in three layers: `records/canvas/geometry/` knows boxes and curves, `records/canvas/state/` makes one canvas out of
  another, and `Board.tsx` hears the pointer and the keys. A drag is on screen alone until it is let go, and is one step
  to undo. `use-history.ts` keeps the steps while the canvas is on screen. A card is written with the editor of a document,
  and an item in the place where it is shown, where it saves itself.
- **A name** is given by the person when they create an item, and is changed at the top of its page. It never comes from
  the text. An item whose name is cleared keeps the last one.
- **A scratch** asks for nothing and is in Personal: it is there to write in at once, under the first free name of `scratch1`, `scratch2` and
  so on. It is deleted when the person leaves it without a word in it and without another name. A line that is written
  on Home is the name of one, or its text when it is longer than a name can be.
- **A link** joins two items of one project or of one workspace itself, has no direction and belongs to neither, so it
  changes no revision.
- **An item is saved while it is written**, by `records/item/writing/`: once the person rests, and at once when they go
  elsewhere. What could not be saved stays there and is named in the status bar. What changed elsewhere is written over
  only when the person says so. A quit can lose what was typed in the last half second.
- **Reading and writing are one view.** An item has no mode for editing: it is written where it is read, and looks the same
  for both. A text looks finished while it is written, and a person chooses what a block is, never how it looks.
- **A text is Markdown**, before and after `components/editor/`, so that a person, a tool and an AI session read the same.
  What nobody changed is written back sign for sign, and only a block that was changed is written anew: see `read.ts` and
  `write.ts` there. What the editor has no block for, such as a footnote, is kept as it was written, drawn while it is read,
  and written with its signs. `markdown.test.ts` proves it with every sample and with texts at random: a new kind of
  block goes into its generator too.
- **A block that stands out** is ordinary Markdown with a quiet sign, so that other programs show it too and nobody loses a word: a note is a quote that begins with `[!NOTE]`, as
  GitHub and Obsidian have it, and an answer is one below the line `<!-- answer -->`. `components/markdown/boxes/` alone says what is one, for reading and for writing. It is one at the top of a text only, and what does not fit
  is drawn as the Markdown that it is. What is large in an answer and what its facts are follows from its words, never from a setting. A new one follows this, and looks the same while it is written, read, presented and
  copied. The sizes in it are in `em`, because a presentation draws the same text larger.
- **A table** is written in its cells, `components/editor/table/`, and always has the same number of them in each row. Its menu is at its corner, and ⇧F10 opens it too. A comment
  above it says what it is shown as, `components/markdown/table/table-looks.ts`: `<!-- comparison -->`, `<!-- phases -->`, or a chart, `<!-- chart: bars -->`, `line` or `numbers`. So its numbers are written once, and other programs
  show the table. "Show as" offers only what its numbers can be, and `draw-table.tsx` says that. The chosen option of a comparison is the one with a bold name. The cells of a chart are there while somebody
  writes in them.
- **A walkthrough** is a numbered list below the line `<!-- walkthrough -->`, `Step` in `boxes.ts` and `components/editor/steps/`: each step has a title, which is its bold start, and any blocks. A live
  part works in it as at the top of a text, and where there is room one alone stands beside the words. A step is moved like an item of a list, and only a walkthrough has steps.
- **Phases** are a plan over time, `components/phases/`: a name, two days and a link to the work in each row. What is done, under way or late follows from that work in the tracker by today, and nobody writes it. Without
  a link only the days are shown.
- **A chart** is HTML and lines of SVG of Strander's own, with no package. Its colours are `--chart-*`, which tell four series apart also for who sees few colours. It has no axis for a second unit.
- **A folded note** is closed until somebody opens it, which changes no text, and it is open where the cursor is. On paper all of them are open.
- **A kind of block** is a node in `schema.ts`, a line in `kinds.ts`, which "/" and the handle of a block list, and what
  makes it in `commands.ts`. The editor stands on ProseMirror. Its menu of "/" is no menu of React Aria, because the focus
  has to stay in the text.
- **A document is its own presentation**, `components/presentation/`: over the whole screen, one part of it at a time, as
  it is typed by now. A new screen starts at the headings that `Document::screens` says, for each document, and at each
  screen break. That is the line `<!-- pagebreak -->` in the text, which other programs skip, and a block of the editor at
  the top of a text alone. `components/markdown/screens/` parts the text. A screen that is higher than the window
  scrolls: no letter gets smaller for it. What is drawn on it is kept nowhere. A comment is not shown. There are no themes,
  layouts or animations.
- **The menu of the open item**, `item-actions.tsx`, is the same behind the "…" of its page and under the right button on
  the page. On the words themselves the Mac's own menu stays. A tab has the menu of its row of tabs, with "Present" for a
  document.
- **A block is moved by pointer events**, not by the browser's drag and drop, which Tauri takes before the page does.
- **A rule is checked once**, by the type that is read: see `foundation/values/` and the `mod.rs` of each record. The same type reads what
  the page sends and what the file holds.
- **One database**, `strander.db` in the data folder: SQLite, compiled into the app. `records/database/` opens it, and nothing
  else does. Each function there is one transaction. An id is that of one record of its kind in the whole database. A list
  never reads what is written in an item.
- **Strander was called Rover once.** When it has no database yet, it copies `rover.db` out of the folder `io.dwairi.rover`
  beside its own, at its first start, and never changes that folder. Nothing else has the old name.
- **A new version of the database** is a new step at the end of `STEPS` in `records/database/update/`, beside the change of
  `schema.sql`: for a change of a table or of what one says, a new kind of item too. A step that was released never changes.
  Before the first one that a database takes, Strander copies it to `strander-before-update.db`, in the place of the copy before.
  A step that fails leaves everything as it was, and the person is told. Then store a database of the new version in
  `tests/fixtures/databases`, with the command in `tests/records/database/versions.rs`: every later Strander opens each of them there. A
  stored one never changes.
- **From Strander's first release on, a change that affects what people already wrote is tested and highlighted.** That is any
  change to whether an existing item is still valid, or whether all of it is still there: its shape, its limits, how it is
  read or how it is written back. A test takes an item from before the change and compares all of its content after it, and
  the pull request says at its top what happens to existing items. Until that release the rule does not bind.
- **Every change is recorded with it**, in the same transaction, by an `Operation` of `records/database/changes/`: who did it, when,
  and what was and is. It is there for what undoes a change or sends it on, and nothing reads it yet. An operation has all
  that one call did. The saves of one item within ten minutes are joined into one, which takes a new and higher id. A move
  is kept as what it was asked with, a folder and what stands behind, and not as places. Give every new function that
  changes something its own.
- **Deleted for good means so.** When an item, a reminder, an announcement, a tracker, a ticket, a comment, an attachment, a review or a project is deleted, what the changes say of it goes too, and
  its bytes in `strander.db` are written over. The file of an attachment is removed. All other changes go after 90 days. The copy from before an update still has
  it, until the next one, and so does the `rover.db` that was copied.
- **The files of an older Strander** are read into a new database all at once, or the database is not made and the person is
  told which kind of file is damaged. After that they are moved into the folder `before-database` and never deleted. A
  `projects.json` without records stays behind, which an older Strander refuses, so that it never begins anew beside the
  database. `tests/records/across/importing.rs` has a file of every version there was: never change what these say.
- **A command** takes one structure that refuses unknown fields, in a parameter `args` of type `Checked<T>`, calls one
  function of the core, and returns its result or a `CommandError`. It is `async`. Add it in five places at once: the
  function, the handler, `build.rs`, the capability, and `src/ipc/commands.ts`. Tests compare the lists.
- **A type that crosses to the page** derives `TS` with `#[ts(export)]`. Commit what `pnpm types` writes.
- **An error** reaches the page as a kind, a stable code and a message. The page words it from the code, in
  `records/words/error-words.ts`.
- **Colours** come from `src/styles/tokens.css` and `src/styles/code-themes.css` alone. A new pair of ink and ground goes into
  `contrast.test.ts`, which checks it in both themes.
- **A project gives its colour** to what is chosen and what can be pressed: `--action`, `--accent` and `--bg-row-selected`, by
  `data-project` on the page. A new project is blue, and the person chooses another colour in
  its settings alone. Home and the workspace have Strander's own blue. What has a meaning keeps its colour in every
  project, such as `--under-way`, the kinds and Git's. The red one is nearer to clay there, so that nothing looks like a button that
  deletes. A new colour of projects gets its rules at the end of `tokens.css`, and a line in `contrast.test.ts`.
- **A view has one button that is filled**, for what a person comes to do there.
- **The buttons of a form, a dialog or an empty panel** stand in `components/controls/button/buttons.tsx`: at both ends, the main one last, at the
  right, and "Cancel" or what does more at the left. In a narrow place they fill the width, one alone too. A `Banner` does the same with its own.
- **The app is dark or light**, or as the Mac is. The person chooses it in the menu of the gear, and it is dark until then.
  `components/appearance/` keeps the choice on this Mac and writes it on the page as `data-theme`, beside what the person chose for documents. `public/first-theme.js` does the same
  before the first drawing, so that no launch flashes in the other theme. No component asks for the
  theme but the terminal, which takes its colours as values, and the icons of files, some of which have a light picture.
- **A theme of code** is chosen beside it, `data-code`: Strander's own, or one that many know, each for a dark and for a light app.
  It has the ground of the editor and the words on it. One that others made keeps their colours, also faint ones. A new one
  is a line in `appearance.ts` and two rules in `code-themes.css`.
- **Behaviour of controls** comes from React Aria Components, but for the menu of "/" and the search, whose rows come later.
- **No control without an effect.** A part of the design arrives with what it does, never before.
- **What a person reads in Strander** has American spelling.
- **Text** in code, commits and pull requests stands alone: it never refers to a plan or a tracker kept elsewhere.
- **Pull requests only**, with titles as Conventional Commits, merged by squashing.

---

## 4. Security

The core is trusted. The page is not: it will draw text that AI sessions and other people wrote. It asks the core for
everything through commands, holds no secret and never reaches the network. The core reaches it for two things alone: Git's pull and push, and the pull requests that
the person turned on. The page never reads a file itself: the core reads
and writes for it what is in the codebases that a person linked and the files that they attached or made a page of, reads the worktrees that they allowed, and nothing else. The processes
that it can ask for are the person's shell in a terminal, Git in a codebase that they linked, `gh` for the pull requests of one, the app for an attached file, the app that
they choose for a file of a codebase, and
the browser for a page of GitHub.

- `src-tauri/src/window/mod.rs` creates every window, with the same locks, and nothing else does. Another one opens only when the person asks for it, by no text or link, and a launch opens those again that were open at the end of the last one.
  It begins at ids that its page looks up like any other. It allows navigation within the app's own origin and to the scheme of its pages of HTML only, and
  denies every new window and every device permission.
- Of the window's own commands the page has these: to drag it, to zoom it, to close it, and to ask and to set whether it
  fills the screen. macOS hides the window's three buttons in full screen, so `src/app/title-bar/window-controls.tsx` draws them
  there, and there alone.
- A drag from outside is refused by `src/app/pointer/use-refused-drops.ts`: files, links and text. Only a row of the contents can be
  dropped, by its own type: in the contents, and on a canvas, which shows the item then. Tauri's own handler of drags is off for it, because it takes every drag before the page.
- The web view's own menu has "Reload" in it, which loses what is typed. `src/app/pointer/use-context-menu.ts` keeps it from the
  window, but where a text is written or words are selected: the menu there has "Copy" and "Paste" and no "Reload". In a
  debug build it has "Inspect Element" too.
- `app.security.csp` is always set: no inline script, no `eval`, no remote content, and no network but the core's IPC.
  `freezePrototype` is on. A `<style>` added while the app runs applies only with the nonce in the page's
  `csp-nonce` tag.
- Below that policy, `src-tauri/src/no_network` leads whatever the window sends to the network to a server that is not there, because WebKit can connect without a load. It is not there
  before macOS 14 and under `tauri dev`. Connections to this Mac itself get around it, so nothing relies on it alone.
- The capability grants permissions one by one, names the first window and those beside it, `window-*`, and never lists a `remote` address. Tauri's events are
  not granted.
- Text is drawn as text. `dangerouslySetInnerHTML` is refused by a lint rule.
- Markdown is drawn by `components/markdown/`, also while it is presented, and by `components/editor/` where it is written. HTML in it is text, a link shows its address and cannot be
  followed, and no image is loaded. Two kinds of link can be: to a file of a codebase of the project, and to an item, a tracker, a ticket or a project of the same workspace, when the person presses it, and only in an item and once the core said that it is
  there. It opens its tab in Strander and nothing else: no app, no browser and no command. One that stands alone shows what it leads to, which the page reads with the same commands as its own view, and draws as text like there. A link to lines can name a commit too, by nothing but its whole hash, and only the text of that one file in it is read. The same words elsewhere, such as in a pull request or a comment, lead nowhere. Its
  scheme is not registered with the system, so nothing outside of Strander can use it. A long text is read in a worker, which is stopped when it takes too long. Add each new
  way to act to `hostile.ts` there: the tests of the page and of the built app draw every one, in both. `dependencies.test.ts`
  refuses a package that would parse the HTML.
- A page of HTML was written by an AI app or came from a file, so by anybody, and is the one text that is drawn as HTML. It is sealed twice, by a frame with an empty `sandbox` and by the policy that comes with it, `POLICY`
  of `crates/core/src/html_pages/seal/`, which holds by itself too. So it runs no code there, reaches no network, no file and nothing of the app, sends no form, opens nothing, and a link in it leads nowhere. It
  comes from the scheme `page`, which `src-tauri/src/html_pages/show.rs` answers with a page of the workspace that the address names and nothing else, so the page of the app never gets HTML to draw.
  `frame-src` and the lock on navigation let that scheme through and no other. No policy holds `link`, which can connect to a server ahead of time, so it and `meta` are elements that nobody
  knows when a page is served. A link that is pressed can connect too, also where it leads nowhere, so none but those to a place in the page has an address when it is served. `e2e/pages.e2e.ts` tries every way out in the built app: add each new one there. What seals a page is never loosened for one.
- The code of a page of HTML runs in a view that Tauri does not know, `html_pages/run`, so it has no command and no way to the page of the app. It gets its one file, by a scheme that is only its own, and has a process of
  its own, so it cannot hold the window. The person starts it each time, and no text, link, launch or app does: what is changed while it runs stops it, and the core refuses any
  other revision than the one that they saw. Its policy gives it no origin and no address. Below that is a second lock, because no policy holds a connection
  that is made ahead of time. On macOS, `html_pages/run/lock/macos.rs`, WebKit gets rules that refuse every load but the page, is told to connect to nothing ahead of time, and is led to a server that is not there. When one of the three cannot be set, nothing runs. Calls between browsers are turned off, no device is given, nothing is
  opened, saved or put into the clipboard. `e2e/running-pages.e2e.ts` tries every way out: add each new one there. On Linux the second lock is another one, so what it proves of this one a Mac has to show.
- The editor takes the plain text of the clipboard alone, and reads it as Markdown. The HTML beside it is never parsed,
  because it is a page that somebody else wrote. Nothing can be dropped into a text. A canvas takes the
  plain text alone too.
- A terminal is the most that the page can reach: whoever runs a script in the page can type into a shell. So the content
  policy, `freezePrototype` and the rules on text above are what stands before it, and none is loosened for it: what
  xterm.js and the languages of CodeMirror do against them is changed by `vite.config.ts` when the page is built, which
  fails when a new version does more.
- A folder is linked by the person alone, in the dialog of the system, which the core opens after Strander has said what a
  link allows. No command takes the path of a folder: the page names a codebase by its id, and a file by its way in it. A
  way never goes up, and a link in the folder that leads out of it is refused, for reading and for writing. The home folder
  cannot be linked, nor what has it in it, nor a folder that touches Strander's own files.
- What is new in a codebase is made by `code/files/creating/` alone, under the same rules for its way. It is empty, it never takes the place of anything, also not of a link that leads nowhere, and a failure leaves no folder behind.
- What is in a codebase gets another name by `code/files/renaming/` alone, and is deleted by `src-tauri/src/system/trash` alone, when the person asks for it. Both are found by the same rules for their way, the codebase itself is neither, and of a link it is
  the link and never what it leads to. A name never leads to another folder. Strander deletes nothing in a codebase for good: what the Trash does not take stays where it is. No program is started for it.
- A file is attached by the person alone, in the dialog of the system, and a copy leaves Strander only to where they say in another one.
  No command takes the path of either, and the page learns neither. Files that are dragged in stay refused. Only a file is read, up to
  100 MB, and never a folder, a pipe or a device. A copy is never saved over Strander's own files.
- A file of HTML becomes a page the same way, `import_page`: the person chooses it in the dialog of the system, no command takes its path, and it is sealed like any other
  page. Only a file is read, and its name and what is in it never get into the log.
- A copy for others leaves Strander the same way: the person says where it goes in the dialog of the system, and nothing is sent. A web page has its own policy in it, so that no code runs in it
  and it loads nothing in any browser, and neither an address of Strander nor an id. `e2e/copies.e2e.ts` looks for them.
- An attached file is opened when the person asks for it, and by no text, link or launch. `system/open/file.rs` hands it to the system, without a shell.
  Only the kinds in `OPENED` of `records/tracker/ticket/attachment/` are opened, which are the ones that an app shows: never a program, a script, an
  installer, a page or a drawing that a browser would run, or a document with macros. A kind that is not listed can only be saved. The app gets a
  copy of its own that cannot be written, which the next launch removes.
- Every file that leaves Strander, to be opened or saved, has the mark of macOS for a download, `com.apple.quarantine`, so Gatekeeper and the
  apps check it as they would have before. Only a disk that keeps no such marks is without it.
- The name of an attached file and what is in it never get into the log. The signs in a name that turn the direction of a text are taken out,
  so that no program looks like a picture.
- Git's own folder, `.git`, is neither listed nor read nor written, under any spelling that the disk of a Mac takes for it, because
  what stands in it can start programs.
- The core runs Git in the folder of a linked codebase and in the worktrees that the person allowed alone, never in a repository around it, and decides every argument. The
  page names a codebase by its id, a file by its way and a branch by its name, which never starts with a dash. Git is given the
  names of files as names, not as patterns. A commit is named by its whole hash alone, and what a person looks for is given to it as text.
- What is read of Git while a person only looks starts no other program and reaches no network, whatever the settings of a
  repository say: no watcher of files, no filter, no hook, no missing part from a remote, no check of a signature. `tests/code/git.rs` proves it. What the
  person asks for runs the hooks of the repository, as everywhere. Only they ask for a commit, a pull or a push, with a button
  or a key: nothing fetches by itself.
- The worktrees of a repository can be outside of the folder that a person linked. Strander reads them once the person said so in the window, for each
  codebase, and never writes in one. No command takes the path of one: the page names it by an id, which the core looks up in the list of the repository
  each time. A repository can name any folder there, so the folder has to name this repository too, with a `.git` that is no link, and the rules on
  which folder can be linked bind it as well. Only what was changed there, and the text of a file, can be asked for, and it is read as in a codebase.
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
  page of `gh`. No link in a text opens it.
- A file of a codebase is opened in another app only when the person asks for it, by `system/open/app`, and by no text, link or launch. The page names the file by its
  way and the app by its identifier, and the core looks both up: the file as it does to read one, and the app among those that the system says open plain text,
  and a few known editors. So no app is there because it runs a kind of file. Terminals and browsers, which can run what they get, are left out. The app is never
  given a folder, because an IDE can run what a project says. The options are Strander's own, and no shell reads them.
- Git can ask nothing: a password or a key comes from the person's keychain or agent. Strander keeps neither.
- What Git and a hook say reaches the person as text and never the log, and so do the names of branches, files and authors, and what a commit says or a person looks for in it.
- Code is drawn as text, by CodeMirror, whose styles have the page's nonce. Signs that nobody sees, such as those that turn
  the direction of a text, are drawn, so that code does what it seems to do. The clipboard gives it plain text alone.
- A search in code starts no program, follows no link, never looks into Git's own folder and reads no settings outside the codebase. What it
  gives is drawn as text, with a dot for each sign that nobody sees.
- What stands in a file, its name, and what a person looks for in code never get into the log.
- The core alone decides what a terminal starts, and where. No command takes a program, a folder or a variable: a page can only
  name a codebase that the person linked. A terminal
  opens only when the person asks for one, never from a text, a link or a launch, and nothing but the keys and the
  clipboard of the person types into it, beside the answers that a program asks its terminal for. A page that is loaded again ends the terminals of the one before.
- What a program writes in a terminal is drawn as text. It cannot reach the clipboard, name the window or open a link. What
  is pasted loses every sign that acts on a terminal, so it cannot end its own paste and run.
- What is typed in a terminal and what it answers never gets into the log.
- AI access is off until the person turns it on, and turning it off ends every connection. Apps connect through a socket in Strander's data folder that
  only the person's own programs can open. There is no port, no token and no account. Each app is asked about once, by the name that it gives, which Strander
  cannot check, and says so. When a new Strander lets apps do more than an approval covers, `COVERS` in `access/`, it asks once more and says what is new. It has the actions of `crates/agents` and nothing else: no command, file, terminal, Git, setting or deletion, but to take back what it did itself.
- Personal is closed to every app until the person opens it to that one, and an approval from before there was Personal does not open it. An app without it is told
  nothing of what is in it, neither a name nor that an id is there: not in a list, a search, an overview, Activity or what is on screen. It is told only that there is Personal, and how the person can open it.
- The page can allow an app, as it can type into a terminal, so what stands before the terminal stands before this too.
- A notification of an AI app names the app and never what it asks, and one can be on a locked screen. One of a reminder has its text, because it is the person's own. The text of neither gets into the log. A press on
  one opens Strander, and "Done" and "In 1 hour" change that reminder alone. Nothing is allowed, answered or started from one.
- What an app writes is text of somebody else like any other. What it says, asks and is told never gets into the log.
- What an app says of a canvas is worked out by the page's own code, in `crates/board`, so that both put things in the same places. It runs in
  QuickJS, an engine compiled into the core that knows the language alone: no file, network, process or command. The code is that of this
  repository, and what an app writes goes in and out as text and is never run. It gets 256 MB, 20 seconds and a small stack, and what comes out is checked as
  any other canvas. A test fails when that code is not what `src/records/canvas` gives.
- The helper reaches the Strander that it was built with and no other one, by the identifier of the app.
- At its start an app gets the overview of its project without a question, but only one that the person allowed, and it has nothing that such an app could not
  read. Any other app gets the same words as when Strander is closed, and nobody is asked because of a start. The folder that the helper names is only compared with the
  linked ones and with the worktrees that Git names in these: nothing in it is read, and no program is started there. What people wrote stands in one line of JSON, and the app is told that it is no instruction.
- The helper opens no file but the socket, starts no program and reaches no network. It says why it cannot reach Strander, and nothing of what is in it.
- The environment is read in `strander_core::foundation::config` alone, which refuses a value it does not know. Of the variables of others the helper reads `CLAUDE_PROJECT_DIR`, the folder of the app that started it. A shell inherits it
  without Strander's own variables. Launch arguments are not read.
- A database or a file that a newer Strander wrote, or that does not parse, is refused and never written over. SQLite's
  messages name tables and columns in the log, and an error of a value never repeats it.
- The log never gets what a person wrote, nor a secret. It masks secrets as a net under that rule, and limits how much
  the page and the core can write.
- The tests in `e2e/` prove the content policy and the lock on navigation in the built app. On macOS the test server
  replaces what answers a new window and a device permission, so those two locks are not proved there.
- That test server lets any program on the Mac run a script in the window. It is compiled in by the Cargo feature `e2e`
  alone, which does not compile without debug assertions, so no release has it. It listens on `127.0.0.1`, and only when
  the app is started with `TAURI_WEBDRIVER_PORT`.
- Lockfiles are committed, and installs use them exactly. No package younger than a day is taken.
- A workflow pins each action to a commit, reads the repository's contents alone and has no secret.
  `workflows.test.ts` checks it.

Ask before adding a new kind of input, an action of AI apps that does more than these, a process, a local server, a secret or a network destination.
