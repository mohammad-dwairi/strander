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

- **The key of a tracker never changes**, and no other of the workspace has it. Sprints are turned on and off without losing anything.
- **A tracker is never in the contents**, and the home page of a project only leads to it.
- **A criterion and a comment are records of their own**, a comment with its author, so that several people can write at once one day. There is nobody to assign one to yet.
- **Tickets have one order over the whole tracker**, that of the person. The board, a sprint and the backlog each show a part of it. A drop names the ticket that comes behind,
  in the whole order, and only the core gives places.
- **One sprint runs at a time.** What is not done at its end goes where the person says.
- **A ticket is dragged by pointer events**, because Tauri takes the browser's drag and drop before the page does.
- **An attachment is Strander's own copy.** Its bytes are under the id alone, so no name is ever a path. A copy is complete before the database knows of it, and is removed
  once the database has forgotten it. A file is never removed because the database does not know it: an older database that somebody put back would lose its files.
- **A link to a pull request keeps the repository and the number**, and never what the pull request comes to: that is asked of GitHub. An AI app is told nothing of GitHub by it, not
  even whether there is such a pull request, and gives the number only for a repository that the person turned on for a codebase of the project.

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
