---
paths:
  - "src/app/contents/**"
  - "src/features/{items,folders}/**"
  - "src/records/{item,folder}/**"
  - "crates/core/src/records/content/**"
  - "crates/core/src/records/across/moving/**"
  - "src-tauri/src/commands/content/**"
---

# Items, folders and the contents

- **An item** is a plan, a document, a canvas, a page of HTML or a scratch. It is in one project, or in the workspace itself, where the id of the
  project is null: `ItemKind::is_in` says which kinds each of the two has. Each kind has one format, `Content` in
  `records/content/item/`, so that all of a kind look the same: a plan has the same sections in the same order, also the empty
  ones, and a document is one text. A canvas has its cards and lines, and a page is one text of HTML. The core says of each section whether it is written, so that whoever reads an item is
  told the same. A new kind is a variant there, with its words in `records/item/kind/kind-words.ts`.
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
- **The menu of the open item**, `item-actions.tsx`, is the same behind the "…" of its page and under the right button on
  the page. On the words themselves the Mac's own menu stays. A tab has the menu of its row of tabs, with "Present" for a
  document.
- **A folder** is made by a person, in a project or in a workspace itself, and can be in another one. An item and a folder
  each name the one they are in, or null for the top level: that is the whole structure. The kind of an item is never told
  by where it is, but by its icon, and Strander makes no folder. Two folders beside each other never have the same name. A
  move changes no revision, so it never stands in the way of what is being written. A deleted folder leaves what was in it
  where the folder was. A scratch is in no folder.
- **The order is the person's own.** Folders and items stand between each other by their `place`, the lowest first. What is
  new stands last. A move names what it goes before, `beforeId`, or null for the end, and only the core gives places.
  `sort_folder` puts one level in order by name, folders first, once: nothing keeps it so. Scratches have an order among
  themselves.
- **To another project or workspace** an item or a folder with all that is in it goes by "Move to…", `features/folders/move-to/` and
  `records/across/moving/`. It loses what holds within one place alone, its links to what stays and the pins there, and the dialog says so first, and also when AI apps can
  see it from then on. What was done to it goes along. A scratch stays in Personal, and a whole project cannot be moved yet.
- **A row of the contents is dragged** with the pointer or the keys, by `app/contents/tree/use-row-drag.tsx`: into a folder, or between two
  rows, where a line shows the spot. `row-layout.ts` says which part of a row is which. What a drop would not change is not
  offered.
- **One menu for a row**, `app/contents/menu/`, opens with the right button, with ⇧F10 and from the row's button. It shows
  the keys of each action, and `contents-actions.ts` acts on them. An action that is new for a row goes into both. The right
  button opens a `ContextMenu` of `components/controls/menu/`, for any other view too.
