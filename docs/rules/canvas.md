---
paths:
  - "src/features/canvas/**"
  - "src/records/canvas/**"
  - "src/components/diagram/**"
  - "crates/board/**"
  - "crates/core/src/records/content/item/formats/canvas/**"
---

# Canvases and diagrams

- **A canvas looks and works as one of Obsidian does**, and can be written as JSON Canvas 1.0. It has no web pages and no images.
- **A shape says what it is**, such as a decision, a class or a table, and never how it looks. The type of a sheet is still `page`.
- **A diagram is shapes and lines**, so that a person can go on with it. A sequence has an order of its own and is no graph, so it is drawn whole, in a card.
- **A text becomes a diagram as Mermaid**, because every AI writes it. The parser is Strander's own and takes what a diagram says, not its styles, its settings or
  its links. A text that it cannot read is refused with the number of the line.
- **The layout runs in the page**, so it leaves out the longest lines of a diagram that would hold the window.
- **A drag is one step to undo.** A key alone acts while the focus is on the board or in one of its bars, and never in a text.
- **A sheet has the editor of a document**, with all that this has. It is on light or on dark paper, in either theme of the app: `data-paper` gives the tokens other
  colours, so nothing that is drawn on one asks for it.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- What an app says of a canvas is worked out by the page's own code, in `crates/board`, so that both put things in the same places. It runs in
  QuickJS, an engine compiled into the core that knows the language alone: no file, network, process or command. The code is that of this
  repository, and what an app writes goes in and out as text and is never run. It gets 256 MB, 20 seconds and a small stack, and what comes out is checked as
  any other canvas. A test fails when that code is not what `src/records/canvas` gives.
