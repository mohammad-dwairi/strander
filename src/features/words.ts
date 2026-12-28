import type { CommandError } from "../ipc/types/CommandError";

/** The letters of a mark: the first of its first two words, or the first two of its only one. */
export function initialsOf(name: string) {
  const words = name.match(/[\p{L}\p{N}]+/gu) ?? [name];
  const letters =
    words.length > 1
      ? words.slice(0, 2).map((word) => [...word][0])
      : [...words[0]].slice(0, 2);
  return letters.join("").toUpperCase();
}

export const dayAndMonth = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
});
export const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "long" });
const dayInShort = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const time = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
});

/** "Tuesday, 12 January" */
export const dayWords = (day: Date) =>
  `${weekday.format(day)}, ${dayAndMonth.format(day)}`;

/** The time for a moment of today, and the day for any other: "09:42" or "12 January", with the year when it is another. */
export function momentWords(moment: string, now: Date) {
  const then = new Date(moment);
  if (then.toDateString() === now.toDateString()) return time.format(then);
  const day = dayAndMonth.format(then);
  return then.getFullYear() === now.getFullYear()
    ? day
    : `${day} ${then.getFullYear()}`;
}

/** The day with its year, where there is little room: "12 Jan 2026". */
export const shortDay = (moment: string) => dayInShort.format(new Date(moment));

/** The day with its year, and the time: "12 January 2026, 09:42". */
export function exactMoment(moment: string) {
  const then = new Date(moment);
  return `${dayAndMonth.format(then)} ${then.getFullYear()}, ${time.format(then)}`;
}

/** The same as `momentWords` inside a sentence: "today at 09:42" or "on 12 January". */
export function sentenceMoment(moment: string, now: Date) {
  const isToday = new Date(moment).toDateString() === now.toDateString();
  return `${isToday ? "today at" : "on"} ${momentWords(moment, now)}`;
}

const reasons: Record<string, string> = {
  "workspace.personal": "Personal is always there and keeps its name.",
  "workspace.not-found": "This workspace does not exist any more.",
  "workspace.changed":
    "This workspace changed after you opened it. Save again to keep what you wrote here.",
  "workspace.too-many": "Strander keeps 50 workspaces at most.",
  "project.not-found": "This project does not exist any more.",
  "project.changed":
    "This project changed after you opened it. Save again to keep what you wrote here.",
  "project.too-many":
    "A workspace has 500 projects at most. Delete one that you no longer need first.",
  "item.not-found":
    "This does not exist any more. Copy what you still need from here.",
  "item.changed":
    "This changed after you opened it. Try again to keep what you wrote here.",
  "item.other-kind": "An item stays of the kind it was created as.",
  "item.already-there": "It is there already.",
  "item.elsewhere": "Scratches and reminders are in Personal alone.",
  "item.link-to-itself": "Nothing can be linked to itself.",
  "item.too-many":
    "There are 500 of these here already, which is the most. Delete one that you no longer need first.",
  "item.damaged":
    "A file with items is damaged, so Strander left it untouched. Restore it from a backup of the items folder, then try again.",
  "item.no-folder": "A scratch stays outside every folder.",
  "folder.not-found": "This folder does not exist any more.",
  "folder.changed":
    "This folder was renamed after you opened it. Try again if you still want to.",
  "folder.name-taken":
    "There is a folder with that name in the same place already. Rename one of them first.",
  "folder.in-itself": "A folder cannot go into itself.",
  "folder.too-many":
    "There are 200 folders here already, which is the most. Delete one that you no longer need first.",
  "tracker.not-found": "This tracker does not exist any more.",
  "tracker.changed":
    "This tracker changed after you opened it. Try again if you still want to.",
  "tracker.key-taken":
    "Another tracker of this workspace has that key already. Choose another one.",
  "tracker.too-many":
    "A project has 50 trackers at most. Delete one that you no longer need first.",
  "column.not-found": "This column does not exist any more.",
  "sprint.not-found": "This sprint does not exist any more.",
  "sprint.changed":
    "This sprint changed after you opened it. Try again if you still want to.",
  "sprint.started": "This sprint was started already.",
  "sprint.another-runs": "Another sprint is running. Finish that one first.",
  "sprint.not-running": "This sprint is not running.",
  "sprint.finished": "This sprint is finished, so it stays as it is.",
  "sprint.too-many": "A tracker has 500 sprints at most.",
  "ticket.not-found":
    "This item does not exist any more. Copy what you still need from here.",
  "ticket.changed":
    "This item changed after you opened it. Try again to keep what you wrote here.",
  "ticket.does-not-fit":
    "That does not go together with this kind of item. Look at it again, then try once more.",
  "ticket.too-many":
    "There are 5000 items in this tracker, which is the most. Delete some that you no longer need first.",
  "criterion.not-found": "This criterion does not exist any more.",
  "criterion.too-many": "An item has 100 acceptance criteria at most.",
  "comment.not-found": "This comment does not exist any more.",
  "comment.changed":
    "This comment changed after you opened it. Try again to keep what you wrote here.",
  "comment.too-many": "An item has 1000 comments at most.",
  "page.unreadable": "Strander could not read this file. Choose another one.",
  "page.too-large":
    "A page can have 300,000 characters at most. Pictures inside the file count too.",
  "page.no-text":
    "This file has no text that Strander can read. Save it as HTML in UTF-8, then try again.",
  "attachment.not-found": "This file is not attached any more.",
  "attachment.unreadable":
    "Strander attaches only files that it can read, and no folders or apps.",
  "attachment.too-large": "A file can have 100 MB at most.",
  "attachment.too-many":
    "An item has 50 files at most. Delete one that you no longer need first.",
  "attachment.missing":
    "Strander’s copy of this file is gone from your Mac. Delete it here and attach the file again.",
  "attachment.not-saved":
    "The file could not be saved there. Choose another folder.",
  "attachment.not-opened":
    "Strander never opens a file of this kind. Save a copy instead.",
  "attachment.no-app":
    "No app on your Mac opened this file. Save a copy instead.",
  "reminder.not-found": "This reminder does not exist any more.",
  "reminder.changed":
    "This reminder changed after you opened Home. Try again if you still want to.",
  "reminder.too-many":
    "There are 500 reminders already, which is the most. Finish or delete one first.",
  "reminder.damaged":
    "A file with reminders is damaged, so Strander left it untouched. Restore it from a backup of the reminders folder, then try again.",
  "pin.too-many":
    "A home page has 12 pinned things at most. Unpin one that you no longer need there first.",
  "announcement.elsewhere":
    "Personal has no announcements, because nobody else sees them there.",
  "announcement.not-found": "This announcement does not exist any more.",
  "announcement.changed":
    "This announcement changed after you opened it. Save again to keep what you wrote here.",
  "announcement.too-many":
    "A home page has 6 announcements at most. Delete one that is no longer needed first.",
  "codebase.not-found": "This codebase is not linked to the project any more.",
  "codebase.linked-already": "This project has that folder already.",
  "codebase.too-wide":
    "Strander cannot link that folder: it is your home folder, or has that or files of Strander or of Git in it. Choose the folder of one codebase.",
  "codebase.no-folder":
    "Strander could not open that folder. Choose another one.",
  "codebase.too-many":
    "A project has 50 codebases at most. Unlink one that you no longer need first.",
  "codebase.folder-missing":
    "The folder of this codebase is not where it was. Put it back, or unlink it and link it from its new place.",
  "code.not-found":
    "This file does not exist any more. Copy what you still need from here.",
  "code.no-app":
    "This app did not open the file. Choose another one in the menu of the file.",
  "code.outside":
    "This leads out of the codebase, so Strander does not open it.",
  "code.no-text": "This file is no text, so there is nothing to show.",
  "code.too-large":
    "This file is larger than 2 MB, so Strander does not open it.",
  "code.read-only": "This file is locked, so it could not be saved.",
  "code.not-allowed":
    "Your Mac does not let Strander at this file. Look at its permissions, then try again.",
  "code.exists": "Something of that name is there already. Choose another one.",
  "code.bad-name":
    "Your Mac does not take that name. Choose a shorter one, without unusual signs.",
  "code.unsaved":
    "What you typed in a file there could not be saved. Open the file and choose what happens to it first.",
  "code.no-trash":
    "Your Mac did not take it to the Trash, so it is still there.",
  "code.changed":
    "Another program changed this file while you wrote in it. Choose which text stays.",
  "git.missing":
    "Git is not installed on this Mac. Install it, for example with “xcode-select --install” in the terminal, then try again.",
  "git.no-repository": "This codebase has no Git any more.",
  "git.half-done":
    "A merge or a rebase is in progress. Finish or abort it in the terminal or in your IDE first.",
  "git.no-identity":
    "Git does not know who commits. Set your name and address in the terminal, with “git config --global user.name” and “git config --global user.email”, then commit again.",
  "git.nothing": "The files that you chose have no uncommitted changes.",
  "git.no-branch": "This branch does not exist any more.",
  "git.no-worktree":
    "This worktree does not exist any more, or it belongs to another repository.",
  "git.worktrees-not-allowed":
    "Strander does not read the worktrees of this codebase until you allow it.",
  "git.no-commit": "This commit does not exist any more.",
  "git.no-branch-name":
    "Git takes no such name for a branch. Use letters, digits, dashes and slashes.",
  "git.branch-taken": "There is a branch with that name already.",
  "git.would-overwrite":
    "Uncommitted changes would be overwritten. Commit them or roll them back first.",
  "git.no-remote":
    "This repository has no remote. Add one in the terminal with “git remote add origin” and its address.",
  "git.no-upstream":
    "This branch has no upstream yet, so there is nothing to pull. Push it first.",
  "git.unreachable":
    "The remote could not be reached. Look at your connection and at the address of the remote, then try again.",
  "git.not-allowed":
    "The remote refused your credentials. Sign in with Git in the terminal once, or add your SSH key, then try again.",
  "git.behind":
    "The push was rejected, because the remote has commits that you do not have. Pull first, then push again.",
  "git.diverged":
    "Your branch and its upstream have diverged. Merge adds a merge commit. Rebase puts your commits on top of the upstream.",
  "git.conflict":
    "The pull ran into merge conflicts, so it was aborted and your branch is as it was. Pull in the terminal or in your IDE to resolve them.",
  "git.too-slow": "Git took too long, so Strander stopped it.",
  "git.refused": "Git refused this.",
  "git.unsaved":
    "A file that is open could not be saved, so nothing was done. Look at it first.",
  "github.no-gh":
    "gh, the command-line tool of GitHub, is not on this Mac. Install it with “brew install gh”, then try again.",
  "github.not-signed-in":
    "gh is not signed in. Sign in with “gh auth login” in the terminal, then try again.",
  "github.no-scope":
    "The key of gh does not allow this. Get one that does with “gh auth refresh --scopes repo” in the terminal, then try again.",
  "github.single-sign-on":
    "The organization asks for its single sign-on. Allow gh there with “gh auth refresh” in the terminal, then try again.",
  "github.not-shown":
    "GitHub does not show this repository to the account that gh uses.",
  "github.no-pull-request": "This pull request does not exist any more.",
  "github.unreachable": "GitHub cannot be reached.",
  "github.too-often":
    "GitHub answers no more questions of yours for now. Try again in an hour.",
  "github.not-allowed":
    "Pull requests are turned off for this repository. Turn them on in the panel “Pull requests”.",
  "github.too-slow": "GitHub took too long to answer.",
  "github.refused": "GitHub or gh refused this.",
  "github.no-browser": "No app on your Mac opened this page.",
  "pull-request.other-branch":
    "Another branch is checked out by now. Close this and open it again.",
  "pull-request.not-pushed":
    "GitHub does not have this branch any more. Push it first.",
  "pull-request.taken": "There is an open pull request of this branch already.",
  "pull-request.nothing-new":
    "This branch has no commit that the other one does not have.",
  "pull-request.no-such-base":
    "GitHub does not have the branch to merge into. Choose another one.",
  "pull-request.no-drafts":
    "This repository takes no drafts. Create it as ready for review.",
  "pull-request.unsure":
    "The connection broke off, so Strander does not know whether GitHub created it. Look there before you try again.",
  "review.changed":
    "The summary was changed elsewhere. Close this and open it again.",
  "review.comment-not-found": "This comment is not in your review any more.",
  "review.comment-changed":
    "This comment was changed elsewhere since you opened it.",
  "review.too-many-comments":
    "This review has 200 comments, which is the most. Send it first.",
  "review.blank": "Write a summary first, so that others know why.",
  "review.another-pending":
    "You began another review of this pull request on GitHub, which takes one at a time. Submit or discard it there, then send this one.",
  "review.own-pull-request":
    "GitHub lets nobody approve their own pull request, or request changes on it. Send it as a comment.",
  "review.place-gone":
    "GitHub took none of the comments, because one is about a commit or a line that this pull request does not have any more. Delete that one from your review, then send it again.",
  "review.unsure":
    "The connection broke off, so Strander does not know whether GitHub got your review. Look there before you send it again.",
  "terminal.not-found": "This terminal is not open any more.",
  "terminal.too-many":
    "There are 20 terminals open, which is the most. Close one first.",
  "records.newer-version":
    "A newer version of Strander saved your workspaces. Update Strander to open them.",
  "records.damaged":
    "The file with your workspaces is damaged or missing, so Strander left it untouched. Restore the folder io.dwairi.strander from a backup, then try again.",
  "records.update-failed":
    "This version of Strander could not take over your workspaces, so it left them as they were. Make sure that there is space on the disk, then try again. If it fails again, go back to the version of Strander that you had before.",
  "change.not-found":
    "What was changed there is gone, so it cannot be undone any more.",
  "change.undone": "This was undone already.",
  "change.changed-since":
    "This was changed again since, so undoing it would lose something newer. Change it by hand.",
  "change.stays": "This cannot be undone here. Change it by hand.",
  "agents.damaged":
    "What you allowed could not be read or saved, so nothing was changed. Make sure that there is space on the disk. If the file agents.json in the folder io.dwairi.strander is damaged, remove it, then try again.",
  "agents.no-door":
    "Strander could not open its connection for apps. Quit Strander, open it again, then try once more.",
  "arguments.invalid":
    "Strander did not accept what you wrote. Check each field and try again.",
};

/** How large a file is, as the Finder says it. */
export function sizeWords(bytes: number) {
  const units = ["byte", "kilobyte", "megabyte"] as const;
  const step = Math.min(2, Math.floor(Math.log10(Math.max(1, bytes)) / 3));
  return new Intl.NumberFormat("en-GB", {
    style: "unit",
    unit: units[step],
    unitDisplay: step ? "short" : "long",
    maximumFractionDigits: step === 2 ? 1 : 0,
  }).format(bytes / 1000 ** step);
}

/** What a person can do about a failure. */
export function errorWords({ code, details }: CommandError) {
  const id = (details as { id?: unknown } | undefined)?.id;
  return (
    reasons[code] ??
    `Something went wrong in Strander. Try again.${typeof id === "string" ? ` The log has the details under ${id}.` : ""}`
  );
}
