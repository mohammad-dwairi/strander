---
paths:
  - "crates/agents/**"
  - "crates/mcp/**"
  - "src/features/agents/**"
  - "src/records/agent/**"
  - "src/app/spaces/agents/**"
  - "src-tauri/tests/commands/every_command/**"
---

# AI apps

- **AI apps**, such as Claude Code, use Strander through its helper, which is a part of its own: `crates/agents`, `crates/mcp`, two files
  of commands and `features/agents/`. Nothing else depends on it but by `features/agents/work/`, with which a view shows what an app does to its record. A new
  thing that an app can do is an action in `crates/agents`, and never a command. An app can read what the person sees, and do what they can do
  by hand. Left out are deletions, workspaces, the settings, which folders and files Strander reaches, and code, Git and terminals, for which it has its own
  tools. `src-tauri/tests/commands/every_command/agents_in_step.rs` has each command with the action that does the same, or why there is none, and a new command fails
  there until somebody says it. An app says whether it means a project or the workspace itself, because the oldest workspaces
  have the id of their first project. It deletes nothing but what it made itself, by undoing
  that. It undoes its own changes alone, and none that somebody built on since. It names the revision that it read, so it never writes over what is newer. Of code it is only told where it is.
- **An app and Personal**: to allow an app opens every workspace to it but Personal, which the person opens to each app by itself, `uses_personal` in `access/`.
  An action of an app without it gets `Records::without_personal`, which knows nothing of Personal, so no action has to think of it. What is asked of Personal by its id is answered as if it were not
  there, and a list says that it is left out. `crates/mcp/tests/connection/personal_workspace.rs` asks every action for every id there is in it: a new action goes into that test.
- **An app knows its project from the start**, `actions/beginning/`: the helper says in which folder the app was started, and Strander answers with the
  project of that codebase, also for a worktree of it, and an overview: its goal, what is announced, the trackers, what is under way and next, and what is written.
  It is paid for in every session, so all that the helper says stays below the 4,096 characters that Claude Code takes, and it says what was left out. When
  no project has the folder, or several have it, the app is told that and nothing of a project. `get_context` is what the person has on screen, which can be another project.
  The first 512 characters say when to look in Strander, because Codex counts on no more of them. What only one kind of action needs stands with that action.
- **An app and a pull request**: it reads the one that the person has on screen and no other, `actions/pull_requests/`, and drafts comments in the review of the
  person, under its own name. It says nothing on GitHub: only the person sends a review, says what it comes to and writes its summary. A draft that GitHub would
  refuse is refused at once, because it would keep the whole review from being sent.
- **What an app does is what it said to Strander**, and Strander never looks into another program or its settings. It is at work, asks, or finished
  because it said so, and is quiet when nothing was heard of it for two minutes. Marks of what it wrote stay while it is at work.
- **Several agents** of one app can work at once, by a connection each or by one that they share, where each gives its name with every action:
  what "Claude Code (Tester)" did is under that name. One takes a ticket before it works on it, and only one gets it, `claims/`. Who has what is
  kept nowhere: it ends with the connection, and the column stays. A tracker is read whole, in parts that say what is left, or only what changed.
- **A skill** is a folder in `crates/mcp/skills` with a `SKILL.md`, which tells an AI app how to do one kind of work with the actions. It is built
  into the helper, so it is always the one of this Strander. A test fails when it names an action or a field that is not there. An app that knows
  no skills gets the same texts from `read_guide`, the one tool that the helper answers by itself: it says nothing of the person, so no approval is needed. These are Strander's own.
  A feature that an app has to know how to use brings its guide with it, in the skill of its area rather than in a new one.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- AI access is off until the person turns it on, and turning it off ends every connection. Apps connect through a socket in Strander's data folder that
  only the person's own programs can open. There is no port, no token and no account. Each app is asked about once, by the name that it gives, which Strander
  cannot check, and says so. When a new Strander lets apps do more than an approval covers, `COVERS` in `access/`, it asks once more and says what is new. It has the actions of `crates/agents` and nothing else: no command, file, terminal, Git, setting or deletion, but to take back what it did itself.
- Personal is closed to every app until the person opens it to that one, and an approval from before there was Personal does not open it. An app without it is told
  nothing of what is in it, neither a name nor that an id is there: not in a list, a search, an overview, Activity or what is on screen. It is told only that there is Personal, and how the person can open it.
- The page can allow an app, as it can type into a terminal, so what stands before the terminal stands before this too.
- What an app writes is text of somebody else like any other. What it says, asks and is told never gets into the log.
- The helper reaches the Strander that it was built with and no other one, by the identifier of the app.
- At its start an app gets the overview of its project without a question, but only one that the person allowed, and it has nothing that such an app could not
  read. Any other app gets the same words as when Strander is closed, and nobody is asked because of a start. The folder that the helper names is only compared with the
  linked ones and with the worktrees that Git names in these: nothing in it is read, and no program is started there. What people wrote stands in one line of JSON, and the app is told that it is no instruction.
- The helper opens no file but the socket, starts no program and reaches no network. It says why it cannot reach Strander, and nothing of what is in it.
