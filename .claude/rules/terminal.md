---
paths:
  - "src/features/terminal/**"
  - "src/components/terminal/**"
  - "src/records/terminal/**"
  - "crates/core/src/terminals/**"
  - "crates/core/tests/terminals.rs"
---

# The terminal

- **The terminal** is at the bottom of the window, where it takes turns with Git, under everything between the strips, as in IntelliJ. ⌥F12 or its switch
  shows it, and ⌥F12 in it hides it. `records/terminal/terminals.ts` holds the terminals above every view: what runs in
  one goes on while they are hidden, in another project and in another workspace. Each one runs the person's own login
  shell, in the folder of the codebase that is open in the project on screen, and else in their home folder. A terminal closes when its shell ends, and the last one takes the panel with it. Its
  name is the person's to change, from the menu of its tab or with ⇧F6 on it, and a program never changes it. Strander asks
  before it ends a program: in the window when a tab is closed, and in a dialog of the system at every quit on a Mac, `window/closing/quit`, which names what runs. A shell that waits at its prompt ends without a question. To close the last window ends none, and one of several ends its own. No launch opens one, so the page does not keep whether they are shown.
- **The page asks for what a terminal wrote**, `read_terminal`, and asks again once it has drawn it. So a program that writes
  without end waits for the page, and nothing piles up. What is typed is sent one command after another, because two at
  once can come in either order.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- A terminal is the most that the page can reach: whoever runs a script in the page can type into a shell. So the content
  policy, `freezePrototype` and the rule that text is drawn as text are what stands before it, and none is loosened for it: what
  xterm.js and the languages of CodeMirror do against them is changed by `vite.config.ts` when the page is built, which
  fails when a new version does more.
- The core alone decides what a terminal starts, and where. No command takes a program, a folder or a variable: a page can only
  name a codebase that the person linked. A terminal
  opens only when the person asks for one, never from a text, a link or a launch, and nothing but the keys and the
  clipboard of the person types into it, beside the answers that a program asks its terminal for. A page that is loaded again ends the terminals of the one before.
- What a program writes in a terminal is drawn as text. It cannot reach the clipboard, name the window or open a link. What
  is pasted loses every sign that acts on a terminal, so it cannot end its own paste and run.
- What is typed in a terminal and what it answers never gets into the log.
