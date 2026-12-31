---
paths:
  - "src/features/linked-folders/**"
  - "src/records/linked-folder/**"
  - "src/app/spaces/linked-folders/**"
  - "crates/core/src/records/code/linked_folder/**"
  - "crates/core/src/code/files/{image,moving}/**"
  - "src-tauri/src/system/open/app/**"
  - "src-tauri/src/commands/code/linked_folder/**"
---

# Linked folders

- **A linked folder is no codebase and none of Strander's own folders.** It is a normal folder of the Mac, which the person uses in Strander as in the
  Finder. It has a panel of its own, and nothing of Strander is moved into it, nor is it listed among the contents.
- **What is in it is not Strander's own**: it keeps the path alone, so to unlink one or to delete its project leaves every file.
- Its files are read, written, named and deleted by the same code as those of a codebase, so all that `code.md` says of these holds for them too.
- **Nothing takes the place of anything.** What moves to where its name is taken stays, and what is copied there gets another name.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- One is linked as a codebase is: by the person alone, in the dialog of the system, which the core opens. The page names a linked folder by its id, and a file by its way in it.
- **No Git runs in one, and no `gh`.** Only a codebase, which the person linked as one, may have what starts programs by its settings. One that has Git is linked as either only after the person said as which.
- A folder that has a `.git` in it is never copied, because nobody but Git writes one. Within one disk it moves whole, as when it gets another name.
- Files move and are copied by `code/files/moving/` alone, when the person asks for it, and only within the linked folders of one project. Both ways are found by the rules of `code.md`. What cannot move within one disk is copied first, and
  then goes to the Trash, so nothing is ever deleted for good.
- An image comes to the page as bytes, and only when `code/files/image/` found in them a PNG, a JPEG, a GIF or a WebP that can be drawn, never an SVG. The page draws it on a canvas, so no address of a file and no exception in the content policy is needed for it.
- A file opens in another app only by a press of the person, in one that `system/open/app` offers for it. Browsers, terminals and whatever else can run what it gets are not offered, and for a kind of file that runs there are the editors of text alone. The app is always named, because the system itself
  would open such a file by running it.
- What an AI app may do here is nothing: it is not told of a linked folder, of its files, nor that one is on screen. A link to a file that the person wrote in a text is only its words and its address there, and never what is in the file.
- The clipboard of the Mac gets no file, and gives none: "Copy" and "Paste" there are Strander's own.
