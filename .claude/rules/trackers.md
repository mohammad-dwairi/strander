---
paths:
  - "src/features/trackers/**"
  - "src/records/tracker/**"
  - "src/app/spaces/trackers/**"
  - "crates/core/src/records/tracker/**"
  - "src-tauri/src/commands/tracker/**"
  - "src-tauri/src/system/open/file.rs"
---

# Trackers and tickets

- **A tracker** is where the work of a project is planned and followed, `features/trackers/`, as in Jira. A project can have
  several, each with its key, such as `PAY`, which no other of the workspace has and which never changes. It is a simple
  board, or Scrum with a backlog and sprints: `usesSprints`, which a person turns on and off without losing anything.
- **Trackers have a panel of their own** at the left, apart from the plans and the documents. Everything that is open is in one
  row of tabs for each side of the page, whatever it is, so that it stays in sight. A tracker is never in the contents,
  and the project's home page only leads to it. `app/spaces/trackers/` has what each part of the window shows of them.
- **An item of a tracker is a ticket in code**, so that nobody takes it for an item of the contents. It is a story, a task, a
  bug, an epic, which has others, or a subtask, which is in one. All of them are in one table with one number each, such
  as `PAY-12`. The core says what goes together, `records/tracker/ticket/`: an epic is in no sprint and in no other epic.
  A criterion and a comment are records of their own, a comment with its author, so that several people can write at once
  one day. There is nobody to assign one to yet.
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
- **An attachment** is Strander's own copy of a file that the person chose, `records/tracker/ticket/attachment/`. The database has its name and
  size, and the folder `attachments` beside it the bytes, under the id alone, so no name is ever a path there. A copy is complete before
  the database knows of it. It is removed once the database has forgotten it, by way of the table `deleted_files`, which a trigger fills
  however an attachment is deleted. A file is never removed because the database does not know it: an older database that somebody put
  back would lose its files. A click opens one, or saves a copy when `can_open` says that its kind is never opened. A backup of
  `strander.db` alone is without them, and the copy from before an update is too.
- **An item of a tracker and a pull request** are linked by the person, on the page of the pull request, one to several either way. The link keeps the
  repository and the number, `ticket_pull_requests`, and never what the pull request comes to: that is asked of GitHub while the tracker is on
  screen, `records/pull-request/linked.ts`, for the newest 100 of a codebase. A card shows it on a line of its own, which opens the pull request. What cannot be asked
  leaves the number alone, and one of a repository that the codebase does not lead to any more cannot be opened. An app reads the links with
  the ticket, and makes and removes them too, each with a line in Activity. It gives the number, and only for a repository that the person turned on for a
  codebase of the project. It is told nothing of GitHub by it, not even whether there is such a pull request.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- A file is attached by the person alone, in the dialog of the system, and a copy leaves Strander only to where they say in another one.
  No command takes the path of either, and the page learns neither. Files that are dragged in stay refused. Only a file is read, up to
  100 MB, and never a folder, a pipe or a device. A copy is never saved over Strander's own files.
- An attached file is opened when the person asks for it, and by no text, link or launch. `system/open/file.rs` hands it to the system, without a shell.
  Only the kinds in `OPENED` of `records/tracker/ticket/attachment/` are opened, which are the ones that an app shows: never a program, a script, an
  installer, a page or a drawing that a browser would run, or a document with macros. A kind that is not listed can only be saved. The app gets a
  copy of its own that cannot be written, which the next launch removes.
- Every file that leaves Strander, to be opened or saved, has the mark of macOS for a download, `com.apple.quarantine`, so Gatekeeper and the
  apps check it as they would have before. Only a disk that keeps no such marks is without it.
- The name of an attached file and what is in it never get into the log. The signs in a name that turn the direction of a text are taken out,
  so that no program looks like a picture.
