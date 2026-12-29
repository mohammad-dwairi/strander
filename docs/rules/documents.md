---
paths:
  - "src/components/{editor,markdown,presentation,chart,phases,diagram,diagram-text}/**"
  - "src/features/items/**"
  - "crates/core/src/records/content/item/formats/**"
  - "src/components/appearance/**"
---

# The text of a document

- **Reading and writing are one view.** An item has no mode for editing: it is written where it is read, and looks the same
  for both. A text looks finished while it is written, and a person chooses what a block is, never how it looks.
- **A text is Markdown**, before and after `components/editor/`, so that a person, a tool and an AI session read the same.
  What nobody changed is written back sign for sign, and only a block that was changed is written anew: see `read.ts` and
  `write.ts` there. What the editor has no block for, such as a footnote, is kept as it was written, drawn while it is read,
  and written with its signs. `markdown.test.ts` proves it with every sample and with texts at random: a new kind of
  block goes into its generator too.
- **A kind of block** is a node in `schema.ts`, a line in `kinds.ts`, which "/" and the handle of a block list, and what
  makes it in `commands.ts`. The editor stands on ProseMirror. Its menu of "/" is no menu of React Aria, because the focus
  has to stay in the text.
- **A block is moved by pointer events**, not by the browser's drag and drop, which Tauri takes before the page does.
- **A block that stands out** is ordinary Markdown with a quiet sign, so that other programs show it too and nobody loses a word: a note is a quote that begins with `[!NOTE]`, as
  GitHub and Obsidian have it, and an answer is one below the line `<!-- answer -->`. `components/markdown/boxes/` alone says what is one, for reading and for writing. It is one at the top of a text only, and what does not fit
  is drawn as the Markdown that it is. What is large in an answer and what its facts are follows from its words, never from a setting. A new one follows this, and looks the same while it is written, read, presented and
  copied. The sizes in it are in `em`, because a presentation draws the same text larger.
- **A folded note** is closed until somebody opens it, which changes no text, and it is open where the cursor is. On paper all of them are open.
- **A table** is written in its cells, `components/editor/table/`, and always has the same number of them in each row. Its menu is at its corner, and ⇧F10 opens it too. A comment
  above it says what it is shown as, `components/markdown/table/table-looks.ts`: `<!-- comparison -->`, `<!-- phases -->`, or a chart, `<!-- chart: bars -->`, `line` or `numbers`. So its numbers are written once, and other programs
  show the table. "Show as" offers only what its numbers can be, and `draw-table.tsx` says that. The chosen option of a comparison is the one with a bold name. The cells of a chart are there while somebody
  writes in them.
- **A chart** is HTML and lines of SVG of Strander's own, with no package. Its colours are `--chart-*`, which tell four series apart also for who sees few colours. It has no axis for a second unit.
- **A walkthrough** is a numbered list below the line `<!-- walkthrough -->`, `Step` in `boxes.ts` and `components/editor/steps/`: each step has a title, which is its bold start, and any blocks. A live
  part works in it as at the top of a text, and where there is room one alone stands beside the words. A step is moved like an item of a list, and only a walkthrough has steps.
- **Phases** are a plan over time, `components/phases/`: a name, two days and a link to the work in each row. What is done, under way or late follows from that work in the tracker by today, and nobody writes it. Without
  a link only the days are shown.
- **A diagram in a text** is a block of code in the language `mermaid`, which other programs draw too. `Markdown` and the editor draw every kind that a canvas reads, with the same parser, shapes and
  layout: `graph-picture.tsx` of the canvas makes a picture of it, which `app/start/app.tsx` gives to the components by `GraphContext`, because these know no feature. While the cursor is in it, its code stands below. It is smaller than on a
  canvas, at most 100 parts, and each is drawn by itself after the text, so that no text holds the window. What cannot be drawn is shown as code, with the reason.
- **A document is its own presentation**, `components/presentation/`: over the whole screen, one part of it at a time, as
  it is typed by now. A new screen starts at the headings that `Document::screens` says, for each document, and at each
  screen break. That is the line `<!-- pagebreak -->` in the text, which other programs skip, and a block of the editor at
  the top of a text alone. `components/markdown/screens/` parts the text. A screen that is higher than the window
  scrolls: no letter gets smaller for it. What is drawn on it is kept nowhere. A comment is not shown. There are no themes,
  layouts or animations.
- **The look of a document**: its name and its headings are in Bricolage Grotesque, `--font-display`, and everything else in the window is in Inter. Whoever draws a text gives it
  the size of its headings, `--heading-size`, so a panel, a comment and a card keep small ones. Two things are off until the person turns them on: the texture of smooth
  paper, `--ground-document`, and the cable. The menu of the gear has the default of each, for all plans, documents and scratches on this Mac. The menu of one has them under "Look", for it alone: `Look` in
  `records/content/item/` keeps only what was chosen, and the rest goes along with the default. An AI app neither reads nor changes it.
- **The strands of the cable** are fine gray lines that never cross, and each gets its colour only shortly before its thing. They stay quiet: no twist, no thicker lines and no more than five at once.
- **The width of a document** is a part of its look: normal, which is the one from the start, wide, or all of its place, `--column` in `item-page.module.css`. No text gets wider than its place, so beside another side of
  the page all three can be the same. A copy for others and a presentation have their own width.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- Text is drawn as text. `dangerouslySetInnerHTML` is refused by a lint rule.
- Markdown is drawn by `components/markdown/`, also while it is presented, and by `components/editor/` where it is written. HTML in it is text, a link shows its address and cannot be
  followed, and no image is loaded. Two kinds of link can be: to a file of a codebase of the project, and to an item, a tracker, a ticket or a project of the same workspace, when the person presses it, and only in an item and once the core said that it is
  there. It opens its tab in Strander and nothing else: no app, no browser and no command. One that stands alone shows what it leads to, which the page reads with the same commands as its own view, and draws as text like there. A link to lines can name a commit too, by nothing but its whole hash, and only the text of that one file in it is read. The same words elsewhere, such as in a pull request or a comment, lead nowhere. Its
  scheme is not registered with the system, so nothing outside of Strander can use it. A long text is read in a worker, which is stopped when it takes too long. Add each new
  way to act to `hostile.ts` there: the tests of the page and of the built app draw every one, in both. `dependencies.test.ts`
  refuses a package that would parse the HTML.
- The editor takes the plain text of the clipboard alone, and reads it as Markdown. The HTML beside it is never parsed,
  because it is a page that somebody else wrote. Nothing can be dropped into a text. A canvas takes the
  plain text alone too.
