---
paths:
  - "src/features/git/**"
  - "src/records/git/**"
  - "src/components/code/{changes,diff,change-popover}/**"
  - "crates/core/src/code/git/**"
  - "crates/core/tests/code/git*"
---

# Git

- **Git is the person's own**, with their settings and keys. `code/git/program/` is the one place that starts it. A repository around the folder of a codebase is not taken.
- **Strander never forces a push and never leaves a merge half done**: a pull with a merge conflict is aborted. A new kind of task follows that.
- **Only "Rollback" loses a change**, for the files that are selected and after a question. One change that is put back in the editor is a step of the text that ⌘Z takes
  back, so nobody is asked.
- **A commit has the files that the person chose**, whole, as the disk has them, and a new one only when they say so. What else is staged stays so. What is typed is saved
  before Git takes the files.
- **A press on a branch only chooses what is listed**, and never checks it out.
- **The page uses Git's own terms**, such as HEAD, remote, upstream and merge conflict. A kind of change has a word beside its colour where there is room.
- **A task of Git goes through `useGitTasks`**, one after another for each codebase, so that its end and its failure are the same in every view.
- **Commits come in Git's own order**, because any other order reads the whole history first.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- The core runs Git in the folder of a linked codebase and in the worktrees that the person allowed alone, never in a repository around it nor in one whose settings lead Git to the files of another folder, and decides every argument. The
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
