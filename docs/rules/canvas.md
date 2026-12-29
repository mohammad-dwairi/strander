---
paths:
  - "src/features/canvas/**"
  - "src/records/canvas/**"
  - "src/components/diagram/**"
  - "crates/board/**"
  - "crates/core/src/records/content/item/formats/canvas/**"
---

# Canvases and diagrams

- **A canvas** is a board without edges, `features/canvas/`, and looks and works as one of Obsidian does. Its nodes are cards
  with a text, sheets, cards that show another item as it is now, groups, and shapes of a diagram; its edges are lines between two of them. The last
  node is drawn above the others. What lies wholly in a group moves with it, and nothing else says that it is in one.
  `records/content/item/formats/canvas/` has the format and its limits. It says everything that JSON Canvas 1.0 can say of these, so that one
  can be written as the other: the six colours are "1" to "6" in their order, and an `item` node is a `file` node. It has
  no web pages and no images. A shape, a sheet and the background have no place in JSON Canvas. `background` says whether the
  board has its dots, for each canvas, and everything falls onto the same places without them.
- **What the board does** is in three layers: `records/canvas/geometry/` knows boxes and curves, `records/canvas/state/` makes one canvas out of
  another, and `Board.tsx` hears the pointer and the keys. A drag is on screen alone until it is let go, and is one step
  to undo. `use-history.ts` keeps the steps while the canvas is on screen. A card is written with the editor of a document,
  and an item in the place where it is shown, where it saves itself.
- **The tools of a canvas** are in `features/canvas/controls/tools.tsx`: to select, the hand, and what makes a card, a sheet, a shape, a group or a line, with
  the action that takes each, whose key is that of most whiteboards. Its button and its tooltip follow from there. A tool that makes something
  gives way to "Select" once it did. The hand is there while the space bar is held too. A key alone acts while the focus is
  on the board or in one of its bars, and never in a text.
- **A sheet** on a canvas, whose type is still `page`, is one of paper with a text as long as a document's, in the same editor with all that it has: the
  handles, the screen breaks and the presentation too. What the editor learns for a document, a sheet has by that. It gets
  higher with its text, and the board goes along with the cursor. A sheet is on light or on dark paper, `data-paper`,
  which gives the tokens other colours in `base.css`, so nothing that is drawn on one knows it. It stays so in either theme of the app.
  `paper.png` is the grain, light and dark specks that show the ground through, and joins itself on every side.
- **A diagram** on a canvas is shapes and lines, so that a person can go on with it. A shape says what it is, such as a
  decision, a class or a table, and never how it looks: `shapes.ts` has its one form and the size that it needs. The end of
  a line says how two of them are related. `layout.ts` gives a diagram its places, with dagre: "Tidy up" for what is on the
  board, and always for a diagram that was read of a text. A line then has `bends`, which lead it around what is between,
  and loses them when one of its ends moves away alone. The layout runs in the page, so it leaves out the longest lines of
  a diagram that would hold the window.
- **A text becomes a diagram** in `records/canvas/mermaid/`, when it is pasted or typed under "Diagram from text…". It is
  Mermaid, because every AI writes it: flowcharts, classes, tables and states. The parser is Strander's own and takes what a
  diagram says, not its styles, its settings or its links. A text that it cannot read is refused with the number of the
  line. A new kind of diagram is a file there.
- **A sequence** has an order of its own and is no graph, so it is not made of shapes: `components/diagram/` draws it, and a canvas has it in a card.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- What an app says of a canvas is worked out by the page's own code, in `crates/board`, so that both put things in the same places. It runs in
  QuickJS, an engine compiled into the core that knows the language alone: no file, network, process or command. The code is that of this
  repository, and what an app writes goes in and out as text and is never run. It gets 256 MB, 20 seconds and a small stack, and what comes out is checked as
  any other canvas. A test fails when that code is not what `src/records/canvas` gives.
