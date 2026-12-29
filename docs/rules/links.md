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

- **Every link is chosen in one place**, `features/search/link-picker/`, from "/" and with ⌘K in a text: it finds what was written in the whole workspace, what is in the same project first, then
  the files of its codebases, and takes an address of the web. On an empty line it makes a live part, and else a link. A link that is pasted alone does the same. Where a text cannot lead to what is in Strander, such as in a ticket, ⌘K asks for an address.
- **A link to a file of the code** is an ordinary link of Markdown in a plan, a document or a scratch, `strander://code/shop/src/Price.java`: the name of the folder
  of a codebase of the project, and the way in it, percent-encoded, `components/links/file-links.ts`. So other programs show it as a link, it says what it leads to, and it
  holds when a codebase is linked again. Nothing of the file is kept. A press on it, or ⌥⏎ in it, opens the
  tab of the file. When the file is gone, or no such codebase is linked, the link says so: it is looked for every five seconds while the item is on screen. An app writes one itself, and `get_context` says what it starts with.
- **A link to lines of a file** ends with them, `#L18-L23`, and `?at=` names the commit in which they were counted, by its whole hash. As a live part it shows these lines where they are by now:
  `components/code/preview/follow-lines.ts` compares the file of that commit with the one on the disk, and `features/live/file/live-lines.tsx` says when they changed since, and how. "The text is still right" names
  the last commit instead, so it is there only once the file is committed. "Copy link to these lines" in the menu of a file makes one, with the commit only where that has the same text. Without a
  commit, or with one that is not there, the lines with these numbers are shown.
- **A link to what is in Strander** is one too: `strander://item/`, `tracker/`, `ticket/` or `project/` and the id, `components/links/record-links.ts`. Its words are the name
  that it had when it was linked, and stay. When it has another one by now, or is gone, the link says so. It is looked up in the workspace of the text alone, `look_up_record`.
- **A live part** is a link to what is in Strander or to a file that stands alone in its paragraph, at the top of a text or in a step of a walkthrough, `components/links/live.ts`: it is drawn as what it leads
  to, as that is now, `features/live/`. In a sentence, a list or a quote it is a link. It stands in a box, so that nobody takes what it shows for the text
  around it. Its name opens what it leads to, and a press anywhere else on it its menu, `components/editor/links/link-menu.tsx`: to open it, to change or copy the link, and to show it as a preview, a compact card,
  `?as=card`, or a link, `?as=link`. A link in a sentence has the same menu behind the small mark after it, and shows below the sentence what is chosen there. ⇧F10 opens either. In a part no link acts and no other part is drawn, so that two documents can lead to each other. Only the text
  of a plan, a document or a scratch has them, also while it is presented. A new kind of record goes into `record-links.ts`, `live-record.tsx` and `rowOf` in `link-picker/row.ts`.
- **What a live part of a tracker shows** is chosen by the person in the same menu and stands in the address, `?show=open`, `features/live/record/tracker-parts.ts`. Without it the card is
  in short, and so is one whose view nobody knows. Another kind that gets views says them the same way.
- **A link of the web** is the same for every site: never add a case for one. In an item it shows its words and its site. Alone in its paragraph, where a live part can be, the person
  can also have it as a compact card or as a preview, from the same menu. The address of another site is not ours to add to, so a comment in the line above says which:
  `<!-- link: card -->` or `<!-- link: preview -->`. Without one it is a link, as in every text from before. An AI app can write the comment, and gets no preview by it: the person is asked first.
- **A preview** is the title, the summary and the picture that a page gives for this, `web_pages/`. The core keeps it with the item, `records/content/link_preview`, and it stays as it was on that day until the person
  asks again. It is no change of the text, so the changes say nothing of it, and it goes with the item. A copy or a presentation shows the preview that is there and asks for none.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- **A site is asked only when the person presses "Get preview" or "Get the preview again"**, once for each press: never because a text is opened, shown, pasted, copied or written by an app. The box says before that the site
  sees the internet address of the person.
- `web_pages/` alone does it. It tells the site nothing of the person, Strander's version or the text, sends no cookie, and takes `https` and `http` alone. It connects to public addresses of the internet only, looked at
  after the name was resolved, at each redirect and for the picture too, so that no text reaches into a home or company network. The size, the time and the number of redirects are limited. The picture can be on another server than the page.
- What a page says of itself is text. Its picture is checked to be PNG, JPEG, GIF or WebP and drawn on a canvas from its bytes, so the content policy still loads no image. No code of the page runs.
- **The browser opens a link of the web** only by a press of the person on that link, in an item, or by "Open in browser" in its menu. `WebAddress` refuses every other scheme and a name or a password in the address. What the log gets is
  neither the address nor the site.
