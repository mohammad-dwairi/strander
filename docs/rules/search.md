---
paths:
  - "src/features/search/**"
  - "src/records/search/**"
  - "crates/core/src/records/across/search/**"
  - "crates/core/src/code/files/searching/**"
---

# The search

- **It never looks into another workspace**, but leads to one by its name. It says at its foot where it looks.
- **What is quick to find stands first**, so that a row never moves once it is there, and Return waits for what is above it.
- **A new field that holds no words**, such as a colour of a card, goes into `NO_WORDS` in `records/across/search/`.
- **The search in code opens four files at once and no more**, because macOS gets slower with each thread beyond. It keeps nothing, and says when there is more than it gives.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- A search in code starts no program, follows no link, never looks into Git's own folder and reads no settings outside the codebase. What it
  gives is drawn as text, with a dot for each sign that nobody sees.
