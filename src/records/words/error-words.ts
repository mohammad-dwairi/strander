import type { CommandError } from '@ipc/types/command-error'

const reasons: Record<string, string> = {
  'workspace.personal': 'Home is always there and keeps its name.',
  'workspace.not-found': 'This workspace does not exist any more.',
  'workspace.changed': 'This workspace changed after you opened it. Save again to keep what you wrote here.',
  'workspace.too-many': 'Strander keeps 50 workspaces at most.',
  'project.not-found': 'This project does not exist any more.',
  'project.changed': 'This project changed after you opened it. Save again to keep what you wrote here.',
  'project.closed-to-ai': 'This is closed to AI.',
  'project.only-person': 'Only you write the instructions for AI.',
  'project.too-many': 'A workspace has 500 projects at most. Delete one that you no longer need first.',
  'item.not-found': 'This does not exist any more. Copy what you still need from here.',
  'item.changed': 'This changed after you opened it. Try again to keep what you wrote here.',
  'item.other-kind': 'An item stays of the kind it was created as.',
  'item.no-document': 'Only a document has versions.',
  'item.no-version': 'This version does not exist any more.',
  'item.already-there': 'It is there already.',
  'item.elsewhere': 'Scratches and reminders are in Home alone.',
  'item.tour-without-project': 'A tour is in a project, because only a project has code.',
  'item.link-to-itself': 'Nothing can be linked to itself.',
  'item.too-many': 'There are 500 of these here already, which is the most. Delete one that you no longer need first.',
  'item.no-folder': 'A scratch stays outside every folder.',
  'folder.not-found': 'This folder does not exist any more.',
  'folder.changed': 'This folder was renamed after you opened it. Try again if you still want to.',
  'folder.name-taken': 'There is a folder with that name in the same place already. Rename one of them first.',
  'folder.in-itself': 'A folder cannot go into itself.',
  'folder.too-many': 'There are 200 folders here already, which is the most. Delete one that you no longer need first.',
  'tracker.not-found': 'This tracker does not exist any more.',
  'tracker.changed': 'This tracker changed after you opened it. Try again if you still want to.',
  'tracker.key-taken': 'Another tracker of this workspace has that key already. Choose another one.',
  'tracker.too-many': 'A project has 50 trackers at most. Delete one that you no longer need first.',
  'column.not-found': 'This column does not exist any more.',
  'sprint.not-found': 'This sprint does not exist any more.',
  'sprint.changed': 'This sprint changed after you opened it. Try again if you still want to.',
  'sprint.started': 'This sprint was started already.',
  'sprint.another-runs': 'Another sprint is running. Finish that one first.',
  'sprint.not-running': 'This sprint is not running.',
  'sprint.finished': 'This sprint is finished, so it stays as it is.',
  'sprint.too-many': 'A tracker has 500 sprints at most.',
  'ticket.not-found': 'This item does not exist any more. Copy what you still need from here.',
  'ticket.changed': 'This item changed after you opened it. Try again to keep what you wrote here.',
  'ticket.does-not-fit': 'That does not go together with this kind of item. Look at it again, then try once more.',
  'ticket.too-many':
    'There are 5000 items in this tracker, which is the most. Delete some that you no longer need first.',
  'criterion.not-found': 'This criterion does not exist any more.',
  'criterion.too-many': 'An item has 100 acceptance criteria at most.',
  'comment.not-found': 'This comment does not exist any more.',
  'comment.changed': 'This comment changed after you opened it. Try again to keep what you wrote here.',
  'comment.closed': 'This comment is closed.',
  'comment.too-many-in-document': 'A document has 500 comments at most. Delete some that are closed.',
  'comment.too-many': 'An item has 1000 comments at most.',
  'web.no-browser': 'No app on your Mac opened this page. Copy the link instead.',
  'page.unreadable': 'Strander could not read this file. Choose another one.',
  'page.too-large': 'A page can have 300,000 characters at most. Pictures inside the file count too.',
  'page.no-text': 'This file has no text that Strander can read. Save it as HTML in UTF-8, then try again.',
  'attachment.not-found': 'This file is not attached any more.',
  'attachment.unreadable': 'Strander attaches only files that it can read, and no folders or apps.',
  'attachment.too-large': 'A file can have 100 MB at most.',
  'attachment.too-many': 'An item has 50 files at most. Delete one that you no longer need first.',
  'attachment.missing': 'Strander’s copy of this file is gone from your Mac. Delete it here and attach the file again.',
  'attachment.not-saved': 'The file could not be saved there. Choose another folder.',
  'attachment.not-opened': 'Strander never opens a file of this kind. Save a copy instead.',
  'attachment.no-app': 'No app on your Mac opened this file. Save a copy instead.',
  'reminder.not-found': 'This reminder does not exist any more.',
  'reminder.changed': 'This reminder changed after you opened Home. Try again if you still want to.',
  'reminder.too-many': 'There are 500 reminders already, which is the most. Finish or delete one first.',
  'pin.too-many': 'A home page has 12 pinned things at most. Unpin one that you no longer need there first.',
  'question.not-found': 'This question does not exist any more.',
  'question.changed': 'This question changed after you opened it. Look at it again, then try once more.',
  'question.decided': 'This question is decided. Reopen it to change it.',
  'question.only-person': 'Only you can do this.',
  'question.too-many': 'A project has 1000 questions at most. Delete some that you no longer need first.',
  'pinned-note.not-found': 'This pinned note does not exist any more.',
  'pinned-note.changed': 'This pinned note changed after you opened it. Save again to keep what you wrote here.',
  'pinned-note.too-many': 'A home page has 6 pinned notes at most. Delete one that is no longer needed first.',
  'codebase.not-found': 'This folder is not linked to the project any more.',
  'codebase.linked-already': 'This project has that folder already.',
  'codebase.too-wide':
    'Strander cannot link that folder: it is your home folder, or has that or files of Strander or of Git in it. Choose a folder in it.',
  'codebase.no-folder': 'Strander could not open that folder. Choose another one.',
  'codebase.too-many': 'A project has 50 codebases at most. Unlink one that you no longer need first.',
  'codebase.folder-missing':
    'This folder is not where it was. Put it back, or unlink it and link it from its new place.',
  'code.not-found': 'This file does not exist any more. Copy what you still need from here.',
  'code.no-app': 'This app did not open the file. Choose another one in the menu of the file.',
  'code.outside': 'This leads out of the linked folder, so Strander does not open it.',
  'code.no-text': 'This file is no text, so there is nothing to show.',
  'code.no-image': 'Strander cannot show this image.',
  'code.too-large': 'This file is larger than 2 MB, so Strander does not open it.',
  'code.read-only': 'This file is locked, so it could not be saved.',
  'code.not-allowed': 'Your Mac does not let Strander at this file. Look at its permissions, then try again.',
  'code.exists': 'Something of that name is there already. Choose another one.',
  'code.bad-name': 'Your Mac does not take that name. Choose a shorter one, without unusual signs.',
  'code.unsaved':
    'What you typed in a file there could not be saved. Open the file and choose what happens to it first.',
  'code.no-trash': 'Your Mac did not take it to the Trash, so it is still there.',
  'code.in-itself': 'A folder cannot go into itself.',
  'code.has-git': 'It has Git in it, which Strander does not copy. Do it in the Finder instead.',
  'code.copied-alone':
    'It is there now, on the other disk, and your Mac did not take the first one to the Trash. Delete that one yourself.',
  'linked-folder.not-found': 'This folder is not linked to the project any more.',
  'linked-folder.not-chosen': 'Strander does not know the folder that you chose any more. Choose it again.',
  'linked-folder.too-many': 'A project has 50 linked folders at most. Unlink one that you no longer need first.',
  'code.changed': 'Another program changed this file while you wrote in it. Choose which text stays.',
  'git.missing':
    'Git is not installed on this Mac. Install it, for example with “xcode-select --install” in the terminal, then try again.',
  'git.no-repository': 'This codebase has no Git any more.',
  'git.other-folder':
    'The repository in this folder is set to use the files of another folder, with “core.worktree”. Strander does not work with it, so that nothing outside of the linked folder is read or changed.',
  'git.half-done': 'A merge or a rebase is in progress. Finish or abort it in the terminal or in your IDE first.',
  'git.no-identity':
    'Git does not know who commits. Set your name and address in the terminal, with “git config --global user.name” and “git config --global user.email”, then commit again.',
  'git.nothing': 'The files that you chose have no uncommitted changes.',
  'git.no-branch': 'This branch does not exist any more.',
  'git.no-worktree': 'This worktree does not exist any more, or it belongs to another repository.',
  'git.worktrees-not-allowed': 'Strander does not read the worktrees of this codebase until you allow it.',
  'git.no-commit': 'This commit does not exist any more.',
  'git.no-branch-name': 'Git takes no such name for a branch. Use letters, digits, dashes, and slashes.',
  'git.branch-taken': 'There is a branch with that name already.',
  'git.would-overwrite': 'Uncommitted changes would be overwritten. Commit them or roll them back first.',
  'git.no-remote':
    'This repository has no remote. Add one in the terminal with “git remote add origin” and its address.',
  'git.no-upstream': 'This branch has no upstream yet, so there is nothing to pull. Push it first.',
  'git.unreachable':
    'The remote could not be reached. Look at your connection and at the address of the remote, then try again.',
  'git.not-allowed':
    'The remote refused your credentials. Sign in with Git in the terminal once, or add your SSH key, then try again.',
  'git.behind':
    'The push was rejected, because the remote has commits that you do not have. Pull first, then push again.',
  'git.diverged':
    'Your branch and its upstream have diverged. Merge adds a merge commit. Rebase puts your commits on top of the upstream.',
  'git.conflict':
    'The pull ran into merge conflicts, so it was aborted and your branch is as it was. Pull in the terminal or in your IDE to resolve them.',
  'git.too-slow': 'Git took too long, so Strander stopped it.',
  'git.refused': 'Git refused this.',
  'git.unsaved': 'A file that is open could not be saved, so nothing was done. Look at it first.',
  'github.no-gh':
    'gh, the command-line tool of GitHub, is not on this Mac. Install it with “brew install gh”, then try again.',
  'github.not-signed-in': 'gh is not signed in. Sign in with “gh auth login” in the terminal, then try again.',
  'github.no-scope':
    'The key of gh does not allow this. Get one that does with “gh auth refresh --scopes repo” in the terminal, then try again.',
  'github.single-sign-on':
    'The organization asks for its single sign-on. Allow gh there with “gh auth refresh” in the terminal, then try again.',
  'github.not-shown': 'GitHub does not show this repository to the account that gh uses.',
  'github.no-pull-request': 'This pull request does not exist any more.',
  'github.no-image': 'This image is not shown here.',
  'github.unreachable': 'GitHub cannot be reached.',
  'github.too-often': 'GitHub answers no more questions of yours for now. Try again in an hour.',
  'github.not-allowed': 'Pull requests are turned off for this repository. Turn them on in the panel “Pull requests”.',
  'github.too-slow': 'GitHub took too long to answer.',
  'github.refused': 'GitHub or gh refused this.',
  'github.no-browser': 'No app on your Mac opened this page.',
  'pull-request.other-branch': 'Another branch is checked out by now. Close this and open it again.',
  'pull-request.not-pushed': 'GitHub does not have this branch any more. Push it first.',
  'pull-request.taken': 'There is an open pull request of this branch already.',
  'pull-request.nothing-new': 'This branch has no commit that the other one does not have.',
  'pull-request.no-such-base': 'GitHub does not have the branch to merge into. Choose another one.',
  'pull-request.no-drafts': 'This repository takes no drafts. Create it as ready for review.',
  'pull-request.unsure':
    'The connection broke off, so Strander does not know whether GitHub created it. Look there before you try again.',
  'review.changed': 'The summary was changed elsewhere. Close this and open it again.',
  'review.comment-not-found': 'This comment is not in your review any more.',
  'review.comment-changed': 'This comment was changed elsewhere since you opened it.',
  'review.too-many-comments': 'This review has 200 comments, which is the most. Send it first.',
  'review.blank': 'Write a summary first, so that others know why.',
  'review.another-pending':
    'You began another review of this pull request on GitHub, which takes one at a time. Submit or discard it there, then send this one.',
  'review.own-pull-request':
    'GitHub lets nobody approve their own pull request, or request changes on it. Send it as a comment.',
  'review.place-gone':
    'GitHub took none of the comments, because one is about a commit or a line that this pull request does not have any more. Delete that one from your review, then send it again.',
  'review.unsure':
    'The connection broke off, so Strander does not know whether GitHub got your review. Look there before you send it again.',
  'answer.gone': 'This comment is not on GitHub any more. Refresh to see what is there now.',
  'answer.review-pending':
    'You began a review of this pull request on GitHub, which holds your answers back. Submit or discard it there, then send this one.',
  'answer.unsure':
    'The connection broke off, so Strander does not know whether GitHub got your answer. Look there before you send it again.',
  'terminal.not-found': 'This terminal is not open any more.',
  'terminal.too-many': 'There are 20 terminals open, which is the most. Close one first.',
  'records.newer-version': 'A newer version of Strander saved your workspaces. Update Strander to open them.',
  'records.damaged':
    'The file with your workspaces is damaged or missing, so Strander left it untouched. Restore the folder io.dwairi.strander from a backup, then try again.',
  'change.not-found': 'What was changed there is gone, so it cannot be undone any more.',
  'change.undone': 'This was undone already.',
  'change.changed-since': 'Undoing this would lose something newer. Change it by hand.',
  'change.stays': 'This cannot be undone here. Change it by hand.',
  'agents.damaged':
    'What you allowed could not be read or saved, so nothing was changed. Make sure that there is space on the disk. If the file agents.json in the folder io.dwairi.strander is damaged, remove it, then try again.',
  'agents.no-app':
    'No app on your Mac opened the extension. Install Claude Desktop, then try again, or save the file and add it there by hand.',
  'agents.no-door':
    'Strander could not open its connection for apps. Quit Strander, open it again, then try once more.',
  'update.unreachable':
    'GitHub did not answer, or has no version for you to install. Check your connection, then try again.',
  'update.refused':
    'What GitHub has is not signed as a version of Strander, so nothing was installed. Try again later, or look at the releases on GitHub.',
  'update.not-installed':
    'The new version could not be installed, and you still have this one. Make sure that Strander is in your Applications folder, then try again.',
  'update.changed': 'There is another version by now. Close this and check again.',
  'update.under-way': 'This version is being installed already.',
  'update.nothing': 'No new version is installed yet. Close this and check again.',
  'arguments.invalid': 'Strander did not accept what you wrote. Check each field and try again.'
}

const titles: Record<string, string> = {
  'change.changed-since': 'It was changed again since'
}

/** What a failure is, for those that have more to say than what the person can do. */
export const errorTitle = ({ code }: CommandError): string | undefined => titles[code]

/** What a person can do about a failure, or nothing without one. */
export function errorWords(error: CommandError): string
export function errorWords(error: CommandError | null | undefined): string | undefined
export function errorWords(error: CommandError | null | undefined) {
  if (!error) {
    return undefined
  }
  const { code, details } = error
  const id = (details as { id?: unknown } | undefined)?.id
  return (
    reasons[code] ??
    `Something went wrong in Strander. Try again.${typeof id === 'string' ? ` The log has the details under ${id}.` : ''}`
  )
}
