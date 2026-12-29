---
paths:
  - "src/components/links/**"
  - "src/components/editor/links/**"
  - "src/components/markdown/links/**"
  - "src/components/code/preview/**"
  - "src/features/live/**"
  - "src/features/search/link-picker/**"
  - "src/records/lookup/**"
---

# Links and live parts

- **Every link is chosen in one place**, `features/search/link-picker/`. A new kind of record goes into `record-links.ts`, `live-record.tsx` and `rowOf` in `link-picker/row.ts`.
- **A link is ordinary Markdown**, so that other programs show it as one. A link to a file has the name of the folder of its codebase, and no id, so that it holds when a
  codebase is linked again. Nothing of the file is kept.
- **The words of a link stay** as they were when it was made. When what it leads to has another name by now, or is gone, the link says so.
- **A link to lines names a commit only where that has the same text.** So "The text is still right" is there only once the file is committed.
- **A live part shows what it leads to as that is now**, in a box, so that nobody takes it for the text around it. In one no link acts and no other part is drawn, so that two
  documents can lead to each other. How it is shown stands in its address, and one that nobody knows is drawn as without it.
