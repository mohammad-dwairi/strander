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

- **A document asks for no form.** A template writes its headings into an empty one, once. Nothing remembers which it was, so no text is ever checked against one.
- **A name is given by the person** and never comes from the text. An item whose name is cleared keeps the last one.
- **A scratch asks for nothing** and is in Personal. It is deleted when the person leaves it without a word in it and without another name.
- **What changed elsewhere is written over only when the person says so.** What could not be saved stays on screen and is named in the status bar.
- **Strander makes no folder.** The kind of an item is told by its icon, and never by where it is. A deleted folder leaves what was in it where the folder was.
- **A move and a link change no revision**, so they never stand in the way of what is being written.
- **The order is the person's own**, and only the core gives places: a move names what it goes before. `sort_folder` sorts once, and nothing keeps it so.
- **To another project or workspace** an item loses its links to what stays and the pins there. The dialog says so first, and also when AI apps can see it from then on.
- **The right button on the words of an item** opens the Mac's own menu, and anywhere else on its page the one of the item.
