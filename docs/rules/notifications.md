---
paths:
  - "crates/core/src/notifications/**"
  - "crates/core/src/records/home/reminder/**"
  - "src-tauri/src/notifications/**"
  - "src/records/{notification,reminder}/**"
  - "src/app/frame/model/use-shown.ts"
---

# Reminders and notifications

- **A reminder** is one line of text with a day, for the person alone, so it is in Personal. The "+" of the contents makes one from anywhere. It can have a time. The core
  keeps the day as it was chosen, and the page says what is today, by the clock of the Mac. One that is late stays until
  it is done, put off or deleted, and one that is done stays in sight for the rest of the day.
- **A reminder notifies** at its time, and at 9:00 when it has none, `crates/core/src/notifications/`. Strander has to be open for it, which it is on a Mac after its window was closed. What came due while it was not, or while
  the Mac slept, is told once at the next look, and several at once are one notification. A time that was over already when it was set is told by nobody. What was told is kept on this Mac,
  `notifications.json`, and not in the records. The core notifies and never a page, so several windows say it once. "Done" and "In 1 hour" are on it.
- **An AI app that waits** for the person, because it asks to be allowed or asks something, notifies when no window of Strander is in front. When macOS does not let Strander notify, the icon in the Dock bounces once.
- **macOS asks whether Strander may notify** when there is something for it: once the first reminder is set, an app waits, or the person turns one of the two on in the menu of the gear. Where it refused, that menu, Home
  and the dialog of a new reminder say so. Only an app that is signed as a whole can notify, so every build is, at least by itself, `signingIdentity` in `tauri.conf.json`. What is started outside of
  a bundle, as by `pnpm tauri dev`, has no notifications, and no control for them.
- **What a notification leads to** reaches the page with the news of its window, `shows` in `window/open_windows.rs`, once. A new kind goes into `Shown` there and into `use-shown.ts` of `app/frame/model/`.

## Security

Promises to the person who uses Strander. Never weaken one to finish a task: stop and ask.

- A notification of an AI app names the app and never what it asks, and one can be on a locked screen. One of a reminder has its text, because it is the person's own. The text of neither gets into the log. A press on
  one opens Strander, and "Done" and "In 1 hour" change that reminder alone. Nothing is allowed, answered or started from one.
