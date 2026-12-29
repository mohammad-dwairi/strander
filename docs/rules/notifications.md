---
paths:
  - "crates/core/src/notifications/**"
  - "crates/core/src/records/home/reminder/**"
  - "src-tauri/src/notifications/**"
  - "src/records/{notification,reminder}/**"
  - "src/app/frame/model/use-shown.ts"
---

# Reminders and notifications

- **Strander has to be open for a reminder to notify.** What came due while it was not, or while the Mac slept, is told once at the next look, and several at once are one notification. A
  time that was over already when it was set is told by nobody.
- **The core notifies and never a page**, so several windows say it once. What was told is kept on this Mac, and not in the records.
- **An AI app that waits** notifies only when no window of Strander is in front.
- **macOS is asked for permission** only when there is something to tell, or when the person turns one of the notifications on.
- **Only an app that is signed as a whole can notify**, so every build is, at least by itself, `signingIdentity` in `tauri.conf.json`. What is started outside of a bundle, as by
  `pnpm tauri dev`, has no notifications.
- **The core keeps the day of a reminder as it was chosen**, and the page says what is today, by the clock of the Mac.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- A notification of an AI app names the app and never what it asks, and one can be on a locked screen. One of a reminder has its text, because it is the person's own. The text of neither gets into the log. A press on
  one opens Strander, and "Done" and "In 1 hour" change that reminder alone. Nothing is allowed, answered or started from one.
