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

- **A codebase** is a folder with code on this Mac that a person linked to a project, `records/code/codebase/`. A project can have
  several, and two projects the same one. Strander keeps the path alone: what is in the folder is not its own, so to
  unlink one or to delete its project leaves every file. The panel "Code" at the left takes turns with the contents, and
  shows one codebase at a time, chosen at its top. It is there in a project alone.
- **A file of a codebase** has a tab in the row of the items, under an id of `records/codebase/places.ts`. `records/codebase/code-files/` holds the
  open ones above every view, with their editor, so that the cursor and what can be undone stay. A file saves itself, once
  the person rests, when they leave it, and with ⌘S. Other programs write the same files: what is on screen is read again
  every two seconds, and follows the disk while nothing is typed in it. Otherwise the person chooses which text stays, and
  neither is written over before. A save names the state that it was typed on, and the core refuses it on any other.
- **Code keeps what the file has**: its line ends, its byte order mark and its rights. A file with more than one kind of line end is
  only read, and so is a locked one. What is no text in UTF-8, or larger than 2 MB, is not opened.
- **The editor of code** is CodeMirror, in `components/code/`. It has the colours of a language, search, folding and what
  every editor has. It completes nothing, and runs and debugs nothing: that stays with the person's own IDE. "Open with" in the menu
  of a file leads there: to an app that the person chooses, once the file is saved, and to the line of the cursor in those that `system/open/app` knows how to tell. Its colours
  are `--code-*`. `languages.ts` there says which language a file is in, and `languages.test.ts` proves each one under a
  frozen prototype, as in the app: one that fails there has no colours. What CodeMirror has not, such as Terraform, is
  in `own-languages.ts`. The icons of files are those of the Material Icon Theme, which the build puts beside the page.
- **The menu of code**, `components/code/menu/`, opens with the right button and with ⇧F10, in a file and on both sides of a diff, in the place of the Mac's own. It has what the editor does
  by keys already, and what is about the line only where it applies: a new action goes into `menu-of-code.tsx` or `diff-view.tsx`. The press puts the cursor there, unless it is on what is selected. "Paste" is the
  web view's own command, so macOS asks once more, with a "Paste" of its own, before the page gets what another app copied. That stays: no command gives the page the clipboard.
- **A new file or folder of a codebase** is made from the menu of a row in the panel "Code", of the space below the rows, which means the codebase itself, or from the "+" at its top, `code/files/creating/` and
  `NewCode` in `features/code/dialogs/new-code.tsx`. On a file it goes beside that one. A name with slashes makes the folders on its way too. A new file is empty and opens at once, with the cursor in it.
- **To rename or delete what is in a codebase** is in the menu of its row in the panel "Code", with ⇧F6 and ⌘⌫, and ⌫ or ⌦ alone delete too. To move it to another folder is not there yet. A new name never takes the place
  of anything, `code/files/renaming/`, and changes no text that names the old one, which the dialog says. The open tabs go along with it. What is typed is saved before either, and where it cannot be, nothing is done.
  What is deleted goes to the Trash of the Mac, `system/trash`, after a question that names it and that Return answers, and its tabs close. So this is the one deletion that does not say "This can’t be undone."
- **Several rows of the panel "Code"** are selected with ⌘, ⇧ and the arrows, as in Finder, and are deleted at once. A press alone opens a file or a folder, and with ⌘ or ⇧ it only selects.
  When the file on screen changes, that one is selected. After a deletion the next row has the focus, so the keys go on.
- **Which codebase a file belongs to** stands on its tab, `index.ts · api`, once the project has several, and never where there is only one. Above every
  file, also above what was changed in one, is the way to it from its codebase, `features/code/file/file-path.tsx`. Both name the codebase of that file, which need not be the open one.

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
- A file of a codebase is opened in another app only when the person asks for it, by `system/open/app`, and by no text, link or launch. The page names the file by its
  way and the app by its identifier, and the core looks both up: the file as it does to read one, and the app among those that the system says open plain text,
  and a few known editors. So no app is there because it runs a kind of file. Terminals and browsers, which can run what they get, are left out. The app is never
  given a folder, because an IDE can run what a project says. The options are Strander's own, and no shell reads them.
- Code is drawn as text, by CodeMirror, whose styles have the page's nonce. Signs that nobody sees, such as those that turn
  the direction of a text, are drawn, so that code does what it seems to do. The clipboard gives it plain text alone.
- What stands in a file, its name, and what a person looks for in code never get into the log.
