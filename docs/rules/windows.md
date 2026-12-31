---
paths:
  - "src/app/{closing,frame,places,tabs,start,title-bar}/**"
  - "src/components/window-storage/**"
  - "src/records/{window,saving}/**"
  - "src-tauri/src/window/**"
---

# Windows, tabs and sides

- **A new kind of tab** says what it shows by `viewOf` of its id, and never by what is on screen, so that it can be on both sides. In `is-gone.ts` of `app/frame/shown/` it says when it is gone.
- **What is opened goes to the side in use**, or to where it is in sight already.
- **One text on both sides is one draft**, where the cursor stays and the steps to undo are the same.
- **A new way to open a record** gets "Open in new window" too. It needs nothing for the way back: `use-places.ts` adds a place by itself.
- **The next launch opens every window again** that was open at the end, and none that the person closed. What only one window should remember goes into `components/window-storage/`,
  and what holds for the Mac, such as the theme, under a plain key. Of records it keeps ids alone.
- **Strander asks before a window is closed** when something would be lost. A new thing that a page alone holds is asked for in `app/closing/closing-window.tsx`.
- **To close the last window ends nothing on a Mac**: it is hidden with its page, so the terminals and the agents go on, and only Quit ends the app. The system never puts such a page to sleep,
  because a program whose terminal nobody reads waits.
- **The page hears of ⌘W before the menu bar**, so that has ⇧⌘W for the window.
