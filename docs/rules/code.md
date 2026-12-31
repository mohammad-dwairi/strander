---
paths:
  - "src/features/code/**"
  - "src/components/code/**"
  - "src/records/codebase/**"
  - "crates/core/src/code/files/**"
  - "crates/core/src/records/code/codebase/**"
  - "src-tauri/src/commands/code/**"
  - "src-tauri/src/system/{open,trash,dialogs}/**"
---

# Codebases and their files

- **What is in a codebase is not Strander's own**: it keeps the path alone, so to unlink one or to delete its project leaves every file.
- **Other programs write the same files.** What is on screen follows the disk while nothing is typed in it. Otherwise the person chooses which text stays, and neither is
  written over before. A save names the state that it was typed on, and the core refuses it on any other.
- **Code keeps what the file has**: its line ends, its byte order mark and its rights. A file with more than one kind of line end is
  only read, and so is a locked one. What is no text in UTF-8, or larger than 2 MB, is not opened.
- **The editor completes nothing, and runs and debugs nothing**: that stays with the person's own IDE, to which "Open with" leads.
- **A language can fail under the frozen prototype** of the app and has no colours then. `languages.test.ts` proves each one: a new one goes in there.
- **"Paste" in the menu of code is the web view's own command**, so macOS asks once more with a "Paste" of its own. That stays: no command gives the page the clipboard.
- **A new name never takes the place of anything**, and changes no text that names the old one, which the dialog says. What is typed is saved before a file is renamed
  or deleted, and where it cannot be, nothing is done.
- **What is deleted goes to the Trash of the Mac**, after a question that names it. So this is the one deletion that does not say "This can’t be undone."

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- A folder is linked by the person alone, in the dialog of the system, which the core opens after Strander has said what a
  link allows. No command takes the path of a folder: the page names a codebase by its id, and a file by its way in it. A
  way never goes up, and a link in the folder that leads out of it is refused, for reading and for writing. The home folder
  cannot be linked, nor what has it in it, nor a folder that touches Strander's own files.
- Git's own folder, `.git`, is neither listed nor read nor written, under any spelling that the disk of a Mac takes for it, because
  what stands in it can start programs.
- What is new in a codebase is made by `code/files/creating/` alone, under the same rules for its way. It is empty, it never takes the place of anything, also not of a link that leads nowhere, and a failure leaves no folder behind.
- What is in a codebase gets another name by `code/files/renaming/` alone, and is deleted by `src-tauri/src/system/trash` alone, when the person asks for it. Both are found by the same rules for their way, the codebase itself is neither, and of a link it is
  the link and never what it leads to. A name never leads to another folder. Strander deletes nothing in a codebase for good: what the Trash does not take stays where it is. No program is started for it.
- A file of a codebase (`linked-folders.md` has it for the others) is opened in another app only when the person asks for it, by `system/open/app`, and by no text, link or launch. The page names the file by its
  way and the app by its identifier, and the core looks both up: the file as it does to read one, and the app among those that the system says open plain text,
  and a few known editors. So no app is there because it runs a kind of file. Terminals and browsers, which can run what they get, are left out. The app is never
  given a folder, because an IDE can run what a project says. The options are Strander's own, and no shell reads them.
- Code is drawn as text, by CodeMirror, whose styles have the page's nonce. Signs that nobody sees, such as those that turn
  the direction of a text, are drawn, so that code does what it seems to do. The clipboard gives it plain text alone.
- What stands in a file, its name, and what a person looks for in code never get into the log.
