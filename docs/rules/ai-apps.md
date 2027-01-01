---
paths:
  - "crates/agents/**"
  - "crates/mcp/**"
  - "src/features/agents/**"
  - "src/records/agent/**"
  - "src/records/ai-access/**"
  - "src/app/spaces/agents/**"
  - "src-tauri/tests/commands/every_command/**"
---

# AI apps

- **An app can read what the person sees, and do what they can do by hand.** Left out are deletions, workspaces, what is pinned to a home page
  and its notes, the settings, which folders and files Strander reaches, and code, Git and terminals, for which it has its own
  tools. A new thing that an app can do is an action in `crates/agents`, and never a command.
- **It deletes nothing but what it made itself**, by undoing that. It undoes its own changes alone, and none that somebody built on since. It names the revision
  that it read, so it never writes over what is newer.
- **Nothing depends on this part** but by `features/agents/work/`, with which a view shows what an app does to its record.
- **What is open to AI is said for a project, never for one app**, because nobody can check which app it is. A new action goes into
  `crates/mcp/tests/connection/closed.rs`, which asks it for every id of what is closed.
- **What the helper says at the start is paid for in every session.** It stays below the 4,096 characters that Claude Code takes, and says what was left out. Its
  first 512 say when to look in Strander, because Codex counts on no more. What only one kind of action needs stands with that action.
- **An AI has the instructions of a project before it changes something there.** They go with its first answer about the project, and a new action names its project in a way that
  `actions/instructions/` knows.
- **On GitHub an app says nothing.** It reads the pull request that the person has on screen and no other, and drafts comments under its own name. Only the
  person sends a review, says what it comes to and writes its summary.
- **What an app does is what it said to Strander**, which never looks into another program or its settings.
- **A feature that an app has to know how to use** brings its guide with it, in the skill of its area rather than in a new one.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- AI access is off until the person turns it on, and turning it off ends every connection. Apps connect through a socket in Strander's data folder that
  only the person's own programs can open. There is no port, no token and no account. Each app is asked about once, by the name that it gives, which Strander
  cannot check, and says so. When a new Strander lets apps do more than an approval covers, `COVERS` in `access/`, it asks once more and says what is new. It has the actions of `crates/agents` and nothing else: no command, file, terminal, Git, setting or deletion, but to take back what it did itself.
- The person alone opens a project to AI or closes it, and so what belongs to no project of a workspace. What is in Personal begins closed. An app is told nothing of what
  is closed, neither a name nor that an id is there: not in a list, a search, an overview, Activity or what is on screen. It is told only that something can be closed, and where the person opens it.
- Strander adds itself to an app only by the command that the person starts or copies, or by the extension that they open or save and the app
  asks them to install. It never writes into the settings of one. Nothing in the extension can run: it names the helper alone.
- The page can allow an app, as it can type into a terminal, so what stands before the terminal stands before this too.
- What an app writes is text of somebody else like any other. What it says, asks and is told never gets into the log.
- The helper reaches the Strander that it was built with and no other one, by the identifier of the app.
- At its start an app gets the overview of its project without a question, but only one that the person allowed, and it has nothing that such an app could not
  read. Any other app gets the same words as when Strander is closed, and nobody is asked because of a start. The folder that the helper names is only compared with the
  linked ones and with the worktrees that Git names in these: nothing in it is read, and no program is started there. What people wrote stands in one line of JSON, and the app is told that it is no instruction.
- One text is an instruction: what the person wrote for AI in a project. They alone write it, and the core refuses it from an app, because every other app follows it. It stands
  apart from all that an app can have written, with the name of its project, and nothing of it is told when the project is closed.
- The helper opens no file but the socket, starts no program and reaches no network. It says why it cannot reach Strander, and nothing of what is in it.
