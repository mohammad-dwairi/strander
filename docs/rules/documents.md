---
paths:
  - "src/components/{editor,markdown,presentation,chart,phases,diagram,diagram-text}/**"
  - "src/features/items/**"
  - "crates/core/src/records/content/item/formats/**"
  - "src/components/appearance/**"
---

# The text of a document

- **Reading and writing are one view.** An item has no mode for editing, but for a tour of code: its keys lead through the steps while it is read. A person chooses what a block is, never how it looks.
- **A text is Markdown**, so that a person, a tool and an AI session read the same. What nobody changed is written back sign for sign, and only a block that was
  changed is written anew. What the editor has no block for is kept as it was written. A new kind of block goes into the generator of `markdown.test.ts`, which
  proves this with texts at random.
- **A block of Strander's own is ordinary Markdown with a quiet sign**, such as `[!NOTE]` or a comment in the line above, so that other programs show it too and nobody
  loses a word. What does not fit is drawn as the Markdown that it is. What it shows follows from its words, never from a setting, and it looks the same while it
  is written, read, presented and copied.
- **The sizes in such a block are in `em`**, because a presentation draws the same text larger.
- **Numbers are written once**, in a table, and a comment above it says that it is shown as a chart. A chart has no package and no axis for a second unit, and its
  colours tell four series apart also for who sees few colours.
- **What is done, under way or late in phases** follows from the work in the tracker, and nobody writes it.
- **A diagram in a text** has at most 100 parts, and each is drawn by itself after the text, so that no text holds the window.
- **A block is moved by pointer events**, not by the browser's drag and drop, which Tauri takes before the page does. The menu of "/" is none of React Aria, because
  the focus has to stay in the text.
- **A presentation is the document**, as it is typed by now. No letter gets smaller for a screen that is too high: it scrolls. What is drawn on it is kept nowhere. There
  are no themes, layouts or animations.
- **The paper texture and the cable are off** until the person turns them on, for all documents or for one. `Look` keeps only what was chosen for one, and the rest goes
  along with the default. An AI app neither reads nor changes it.
- **Whoever draws a text gives it the size of its headings**, `--heading-size`, so that a panel, a comment and a card keep small ones.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- Text is drawn as text. `dangerouslySetInnerHTML` is refused by a lint rule.
- Markdown is drawn by `components/markdown/`, also while it is presented, and by `components/editor/` where it is written. HTML in it is text, and in what GitHub gives elements of ours, `github.md`. A link shows its address and cannot be
  followed, and no address of an image is loaded. In an item alone, three kinds of link can be, and in a text of GitHub the first of them. One to a page of the web shows its site, and its whole address when the pointer is on it, and a press opens the browser: `links.md` has the rules. The others lead to a file of a codebase or a linked folder of the project, and to an item, a tracker, a ticket or a project of the same workspace, when the person presses it, and once the core said that it is
  there. Such a one opens its tab in Strander and nothing else: no app, no browser and no command. One that stands alone shows what it leads to, which the page reads with the same commands as its own view, and draws as text like there, or, for an image of a linked folder, on a canvas by the rules of `linked-folders.md`. A link to lines can name a commit too, by nothing but its whole hash, and only the text of that one file in it is read. The same words elsewhere, such as in a pull request or a comment, lead nowhere. Its
  scheme is not registered with the system, so nothing outside of Strander can use it. A long text is read in a worker, which is stopped when it takes too long. Add each new
  way to act to `hostile.ts` there: the tests of the page and of the built app draw every one, in both. `dependencies.test.ts`
  refuses a package that would parse the HTML, also that of GitHub.
- The editor takes the plain text of the clipboard alone, and reads it as Markdown. The HTML beside it is never parsed,
  because it is a page that somebody else wrote. Nothing can be dropped into a text. A canvas takes the
  plain text alone too.
