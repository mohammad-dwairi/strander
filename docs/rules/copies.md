---
paths:
  - "src/features/copies/**"
  - "src/records/copy/**"
  - "crates/core/src/html_pages/{copy,words}/**"
  - "e2e/copies.e2e.ts"
---

# Copies for others

- **A copy for others**, `features/copies/`, is made of a document with "Save a copy…" in its menu: a web page in one file, Markdown, or what the dialog of the system to print makes a PDF
  of. The view shows the copy as others get it, on light ground in either theme, `showOnPaper`. What it shows of Strander is in it as it is now, with the day, and never changes after that.
  The person sees a list of these first and takes out what others should not see. Code is out until they say so. How high a page of HTML is there, they say too: it is sealed, so Strander cannot see where it ends. A web page is what the window drew, `snapshot.ts`, with the rules of
  style that it needs, so a new live part is in it by itself. A picture on a canvas becomes one in the file. In Markdown it is written out, `markdown.ts`: a new one needs its words there. A page of HTML has one kind of copy, the page itself.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- A copy for others leaves Strander only to where the person says in the dialog of the system, and nothing is sent. A web page has its own policy in it, so that no code runs in it
  and it loads nothing in any browser, and neither an address of Strander nor an id. `e2e/copies.e2e.ts` looks for them.
