---
paths:
  - "src/features/pages/**"
  - "src/records/page/**"
  - "crates/core/src/html_pages/**"
  - "src-tauri/src/html_pages/**"
  - "e2e/{pages,running-pages}.e2e.ts"
---

# Pages of HTML

- **A page of HTML**, `features/pages/`, is made and changed by AI apps, and the person can bring one in that was made elsewhere, with "New page from HTML file…": it is one text of UTF-8 under the name
  of its file, which Strander reads once and knows nothing of afterwards. What such a page loads from the web is not shown. The person sees one finished thing and never its
  code, until they choose "Show file" in the menu of the page: there it can be written in too, with the editor of code, and saves itself like any other item. A page has no other way to be written in. It is an item like any other: with a folder, a pin, a place in the search, a line in Activity where a
  change can be undone, and a card in a document or on a canvas, where it is a picture of itself. The core gives it the tokens and the typefaces of Strander, `html_pages/look/page.css`, so
  that one without a style looks like a document, in either theme and in the colour of its project. `page-fonts.test.ts` compares the typefaces with those of the app.
- **The code of a page** runs only in its tab, once the person presses "Run", `features/pages/tab/running-page.tsx`, and until they press "Stop" or leave it. Everywhere else, and before, the page is its still
  picture, which has to say something by itself. It runs in a view of its own that the system draws above the window, `src-tauri/src/html_pages/run`, so the page of the app hides it while a menu or a dialog is above that place.
  One page runs at a time in each window, also with two sides, and nothing of it is kept.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- A page of HTML was written by an AI app or came from a file, so by anybody, and is the one text that is drawn as HTML. It is sealed twice, by a frame with an empty `sandbox` and by the policy that comes with it, `POLICY`
  of `crates/core/src/html_pages/seal/`, which holds by itself too. So it runs no code there, reaches no network, no file and nothing of the app, sends no form, opens nothing, and a link in it leads nowhere. It
  comes from the scheme `page`, which `src-tauri/src/html_pages/show.rs` answers with a page of the workspace that the address names and nothing else, so the page of the app never gets HTML to draw.
  `frame-src` and the lock on navigation let that scheme through and no other. No policy holds `link`, which can connect to a server ahead of time, so it and `meta` are elements that nobody
  knows when a page is served. A link that is pressed can connect too, also where it leads nowhere, so none but those to a place in the page has an address when it is served. `e2e/pages.e2e.ts` tries every way out in the built app: add each new one there. What seals a page is never loosened for one.
- The code of a page of HTML runs in a view that Tauri does not know, `html_pages/run`, so it has no command and no way to the page of the app. It gets its one file, by a scheme that is only its own, and has a process of
  its own, so it cannot hold the window. The person starts it each time, and no text, link, launch or app does: what is changed while it runs stops it, and the core refuses any
  other revision than the one that they saw. Its policy gives it no origin and no address. Below that is a second lock, because no policy holds a connection
  that is made ahead of time. On macOS, `html_pages/run/lock/macos.rs`, WebKit gets rules that refuse every load but the page, is told to connect to nothing ahead of time, and is led to a server that is not there. When one of the three cannot be set, nothing runs. Calls between browsers are turned off, no device is given, nothing is
  opened, saved or put into the clipboard. `e2e/running-pages.e2e.ts` tries every way out: add each new one there. On Linux the second lock is another one, so what it proves of this one a Mac has to show.
- A file of HTML becomes a page by the person alone, `import_page`: they choose it in the dialog of the system, no command takes its path, and it is sealed like any other
  page. Only a file is read, and its name and what is in it never get into the log.
