---
paths:
  - "src/components/links/**"
  - "src/components/editor/links/**"
  - "src/components/markdown/links/**"
  - "src/components/code/preview/**"
  - "src/features/live/**"
  - "src/features/tours/**"
  - "src/features/search/link-picker/**"
  - "src/records/lookup/**"
  - "src/records/web-link/**"
  - "src-tauri/src/commands/content/web_links.rs"
  - "e2e/web-links.e2e.ts"
---

# Links and live parts

- **Every link is chosen in one place**, `features/search/link-picker/`, but for lines that a person drags over beside a step of a tour. A new kind of record goes into `record-links.ts`, `live-record.tsx` and `rowOf` in `link-picker/row.ts`.
- **A link is ordinary Markdown**, so that other programs show it as one. A link to a file has the name of the folder of its codebase or its linked folder, and no id, so that it holds when
  that is linked again. Nothing of the file is kept.
- **The words of a link stay** as they were when it was made. When what it leads to has another name by now, or is gone, the link says so.
- **A link to lines names a commit only where that has the same text.** So "The text is still right" is there only once the file is committed.
- **A live part shows what it leads to as that is now**, in a box, so that nobody takes it for the text around it. In one no link acts and no other part is drawn, so that two
  documents can lead to each other. How it is shown stands in its address, and one that nobody knows is drawn as without it.
- **A link of the web is the same for every site.** Never add a case for one. That it is shown as a card stands in a comment in the line above, because the address of another site is
  not ours to add to. One without it is a link.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- **Strander asks no site for anything**, also not for the title or the picture of the page that a link leads to.
- **The browser opens a link of the web** only by a press of the person on that link, in an item or a text of GitHub, or by "Open in browser" in its menu. `WebAddress` refuses every scheme but `http` and `https`, and a name or a password in
  the address. The log gets neither the address nor the site.
