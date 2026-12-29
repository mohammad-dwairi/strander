---
paths:
  - "src/features/git/**"
  - "src/records/git/**"
  - "src/components/code/{changes,diff,change-popover}/**"
  - "crates/core/src/code/git/**"
  - "crates/core/tests/code/git*"
---

# Git

- **Git** is the person's own, `strander_core::code::git`, with their settings and keys, so it does here what it does in a terminal. `program/` there is the one place that starts it. It
  is there when Git's own folder is right in the folder of a codebase, and a repository around it is not taken. The row under the
  name of the codebase has the branch, pull and push, and counts what was changed. The panel "Commit", the third at the left,
  has the changed files below their groups, with the tools of IntelliJ above them, and the message. Only "Rollback" there loses a change, for the
  files that are selected and after a question. Strander never forces a push and never leaves a merge half done: a pull with a merge
  conflict is aborted. A new kind of task follows that. The page uses Git’s own terms, such as HEAD, remote, upstream and merge conflict.
- **A task of Git** goes through `useGitTasks`, one after another for each codebase, so that its end and its failure are the same in every
  view. Strander knows a failure by Git's English words, `REASONS` in `code/git/failure.rs`. One that it does not know is told with these.
- **What was changed** is read every two seconds while the code, the commit or a file is on screen, and less often where Git is slow.
  `records/git/changes.ts` gives each kind its colour, `--git-*`, with a word beside it where there is room. What Git ignores has one
  too, and a folder that is ignored as a whole is one entry, which Git does not look into. A commit has the
  files that the person chose, whole, as the disk has them: the ones that Git knows unless they say no, and a new one only when
  they say so. What else is staged stays so. What is typed is saved before Git takes the files.
- **The commits** are in the panel "Git" at the bottom, `features/git/history/`, which takes turns with the terminal: the branches,
  the commits of the chosen one or of all, and what the chosen commit changed. A press on a branch only chooses what is listed, and never checks
  it out. `code/git/commits/` gives the commits in parts of 200, in Git's own order, because any other order reads the whole history first. They
  are read again once a branch moves, and not every two seconds. A search goes through the messages, and a start of a hash finds its commit. A
  merge is compared with its first parent.
- **The graph** beside the commits says what leads to what, `features/git/history/graph.ts`, in the page alone and out of the commits that are listed. A line keeps
  its lane until the commit that it leads to, and twelve lanes are drawn at most. Its colours, `--graph-*`, only tell the lines apart. It is not there while a person looks for a message, a hash
  or an author, because what leads to what is not among those then. The menu of a commit starts a branch there, which is checked out, and lists the commits of its author.
- **The worktrees** take turns with the commits in the panel "Git", `code/git/worktrees/` and `features/git/worktrees/`, because agents work in them. Each row
  has what is checked out, its folder, its last commit and how many files are changed. That a worktree exists is read in the linked folder. What
  is in the others is read only once the person allowed it, for each codebase, `reads_worktrees`, and this can be taken back in the menu of the panel.
  Only the rows in sight are read, every ten seconds, and the chosen one every two. A file that was changed there has a tab, named by the folder of the worktree.
- **Blame** is shown beside the numbers of the lines once the person turns it on for a file, with the right button there or in its menu, until its tab is closed. Git is asked about
  the last commit alone, `code/git/blame/`, and only once for each. The page finds the lines of it in what is typed by now, so a line that was changed has no name. A press on
  one shows its commit in the panel "Git".
- **What changed in a file** has a tab of its own, "changes", with both states beside each other, and marks beside the lines in the editor.
  Both are `@codemirror/merge`, which gives up exactness on a large text before it holds the window.
- **One change is put back** where it is seen: from the mark beside its lines in the editor, which shows what stood there, with the arrow between the
  sides of a diff, and with ⌥⌘Z at the cursor. Nobody is asked, because it is a step of the text that ⌘Z takes back. So the tab "changes" has no
  text of its own: it is the open file of `records/codebase/code-files/`, which ends with the last of its two tabs, and a save that another program came before is refused as
  everywhere. `components/code/changes/rollback.ts` works out the lines. A diff of a commit, a worktree or a pull request offers none.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- The core runs Git in the folder of a linked codebase and in the worktrees that the person allowed alone, never in a repository around it, and decides every argument. The
  page names a codebase by its id, a file by its way and a branch by its name, which never starts with a dash. Git is given the
  names of files as names, not as patterns. A commit is named by its whole hash alone, and what a person looks for is given to it as text.
- What is read of Git while a person only looks starts no other program and reaches no network, whatever the settings of a
  repository say: no watcher of files, no filter, no hook, no missing part from a remote, no check of a signature. `tests/code/git.rs` proves it. What the
  person asks for runs the hooks of the repository, as everywhere. Only they ask for a commit, a pull or a push, with a button
  or a key: nothing fetches by itself.
- The worktrees of a repository can be outside of the folder that a person linked. Strander reads them once the person said so in the window, for each
  codebase, and never writes in one. No command takes the path of one: the page names it by an id, which the core looks up in the list of the repository
  each time. A repository can name any folder there, so the folder has to name this repository too, with a `.git` that is no link, and the rules on
  which folder can be linked bind it as well. Only what was changed there, and the text of a file, can be asked for, and it is read as in a codebase.
- Git can ask nothing: a password or a key comes from the person's keychain or agent. Strander keeps neither.
- What Git and a hook say reaches the person as text and never the log, and so do the names of branches, files and authors, and what a commit says or a person looks for in it.
