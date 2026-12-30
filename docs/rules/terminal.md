---
paths:
  - "src/features/terminal/**"
  - "src/components/terminal/**"
  - "src/records/terminal/**"
  - "crates/core/src/terminals/**"
  - "crates/core/tests/terminals.rs"
---

# The terminal

- **What runs in a terminal goes on** while it is hidden, in another project and in another workspace, so the terminals are held above every view.
- **Strander asks before it ends a program**, and not for a shell that waits at its prompt. To close the last window ends none, and one of several ends its own.
- **No launch opens a terminal.** A program never changes the name of one: that is the person's.
- **The page asks for what a terminal wrote**, and asks again once it has drawn it. So a program that writes without end waits for the page, and nothing piles up. What is
  typed is sent one command after another, because two at once can come in either order.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- A terminal is the most that the page can reach: whoever runs a script in the page can type into a shell. So the content
  policy, `freezePrototype` and the rule that text is drawn as text are what stands before it, and none is loosened for it: what
  xterm.js and the languages of CodeMirror do against them is changed by `vite.config.ts` when the page is built, which
  fails when a new version does more.
- The core alone decides what a terminal starts, and where. No command takes a program, a folder or a variable: a page can only
  name a codebase that the person linked. A terminal
  opens only when the person asks for one, never from a text, a link or a launch, and nothing but the keys and the
  clipboard of the person types into it, beside the answers that a program asks its terminal for and the one line below. A page that is loaded again ends the terminals of the one before.
- A press on “Add in terminal” opens one that runs one command, which adds Strander to Claude Code or Codex. The core holds the whole line. The page says which of the
  two, and no text, launch or AI app can start it. No other command is ever run for the person.
- What a program writes in a terminal is drawn as text. It cannot reach the clipboard, name the window or open a link. What
  is pasted loses every sign that acts on a terminal, so it cannot end its own paste and run.
- What is typed in a terminal and what it answers never gets into the log.
