---
paths:
  - "src/components/links/**"
  - "src/components/editor/links/**"
  - "src/components/markdown/links/**"
  - "src/components/code/preview/**"
  - "src/features/live/**"
  - "src/features/search/link-picker/**"
  - "src/records/lookup/**"
  - "src/records/web-link/**"
  - "crates/core/src/web_pages/**"
  - "crates/core/src/records/content/link_preview/**"
  - "src-tauri/src/commands/content/web_links.rs"
  - "e2e/web-links.e2e.ts"
---

# Links and live parts

- **Every link is chosen in one place**, `features/search/link-picker/`. A new kind of record goes into `record-links.ts`, `live-record.tsx` and `rowOf` in `link-picker/row.ts`.
- **A link is ordinary Markdown**, so that other programs show it as one. A link to a file has the name of the folder of its codebase, and no id, so that it holds when a
  codebase is linked again. Nothing of the file is kept.
- **The words of a link stay** as they were when it was made. When what it leads to has another name by now, or is gone, the link says so.
- **A link to lines names a commit only where that has the same text.** So "The text is still right" is there only once the file is committed.
- **A live part shows what it leads to as that is now**, in a box, so that nobody takes it for the text around it. In one no link acts and no other part is drawn, so that two
  documents can lead to each other. How it is shown stands in its address, and one that nobody knows is drawn as without it.
- **A link of the web is the same for every site.** Never add a case for one. How it is shown stands in a comment in the line above, because the address of another site is not ours to add to, and one
  without it is a link, as in every text from before.
- **A preview stays as it was on its day** until the person asks again. A copy or a presentation shows the one that is there and asks no site.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- **A site is asked only when the person presses "Get preview" or "Get the preview again"**, once for each press: never because a text is opened, shown, pasted, copied or written by an app. The box says before that the site
  sees the internet address of the person.
- `web_pages/` alone does it. It tells the site nothing of the person, Strander's version or the text, sends no cookie, and takes `https` and `http` alone. It connects to public addresses of the internet only, looked at
  after the name was resolved, at each redirect and for the picture too, so that no text reaches into a home or company network. The size, the time and the number of redirects are limited. The picture can be on another server than the page.
- What a page says of itself is text. Its picture is checked to be PNG, JPEG, GIF or WebP and drawn on a canvas from its bytes, so the content policy still loads no image. No code of the page runs.
- **The browser opens a link of the web** only by a press of the person on that link, in an item, or by "Open in browser" in its menu. `WebAddress` refuses every other scheme and a name or a password in the address. What the log gets is
  neither the address nor the site.
