---
paths:
  - "src/features/search/**"
  - "src/records/search/**"
  - "crates/core/src/records/across/search/**"
  - "crates/core/src/code/files/searching/**"
---

# The search

- **The search** is one window, `features/search/`, over what was written in Strander and over the code. ⇧ pressed twice, or its button in the
  title bar, looks for everything and shows a few of each kind, with a row that leads to all of it. In a project it looks in that one, on Home in the
  whole workspace, and it says so at its foot. It never looks into another workspace, but leads to one by its name: with nothing typed the first ones stand there with their keys, and ⌘↩ opens one in a new window. `kinds.ts` has the kinds: a new one is a line there and a group in `use-groups.ts`.
  What is quick to find stands first, so that a row never moves once it is there, and Return waits for what is above it.
- **What was written** is found by all of its words, in any order: the names first, `records/across/search/`. An AI app searches with the same code. A new
  field that holds no words, such as a colour of a card, goes into `NO_WORDS` there.
- **The search in code** is a part of it: ⇧⌘O finds a file by its name, also by the starts of its words,
  `pca` for `PriceCache`, and ⇧⌘F finds a text and shows the lines around it. It looks in the codebase that is open. `code/files/searching/` reads
  the disk for each search and keeps nothing. It opens four files at once and no more, because macOS gets slower with each thread beyond. It leaves out what the
  `.gitignore` files name, links, and what cannot be opened here. The page asks for one search at a time, and of what is typed meanwhile only for the last.
  It gives the first 200 lines or 100 files and says when there is more. Capitals are not told apart, and a text is no pattern.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- A search in code starts no program, follows no link, never looks into Git's own folder and reads no settings outside the codebase. What it
  gives is drawn as text, with a dot for each sign that nobody sees.
