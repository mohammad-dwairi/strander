---
paths:
  - "src/app/{frame,places,tabs,start,title-bar}/**"
  - "src/components/window-storage/**"
  - "src/records/{window,saving}/**"
  - "src-tauri/src/window/**"
---

# Windows, tabs and sides

- **Several projects are open at once**, as tabs of one window, `app/tabs/project-tabs.tsx`, which are in sight in a
  project, from the second one on.
  The page of the workspace has no tab: its name in the title bar leads there. `app/places/use-places.ts` holds what is open in each, so that a person comes back to where they left it. The
  title bar names the project on screen, and its menu leads to the open ones, to the last ones and to all.
- **The page has one side or two**, beside each other, and never one above the other: `app/places/sides.ts` says what each one has, without a view, and `app/frame/side/` draws them alike. A tab
  goes to the other side from its menu or by a drag to the right half, and a side whose last tab goes closes. Whatever has a tab can be on either side, and the same thing on both. Every project has
  its own two, in the first of which its home page stays. Home covers both, because it has no tabs. The share of each is the person's, on this Mac. A launch opens both again.
- **One side is the one in use**: where the person pressed, typed or came to with the keys. Its tab is marked. What is opened goes there, or to where it is in sight already, and so do ⌘W, Back, the details, the way in the
  status bar, the codebase at the left and what AI apps are told is on screen. A new kind of tab says what it shows by `viewOf` of its id, and never by what is on screen, so that it can be on both sides.
- **One text on both sides is one draft.** The views of an item, a ticket or a file share what is typed and what is saved, and what is typed in one is in the other at once, where the cursor stays. A draft ends when the last
  view of it does, `show` in `records/saving/`. `components/editor/elsewhere/` puts it into the other view of a text, and `components/code/editor/` has a second view of the same file, with the same steps to undo.
- **Several windows** can be open, `window/open_windows.rs` and `records/window/`. "Open in new window" is in the menu of a project, a tab, a tracker and a codebase, and ⇧F4 does it
  for what is on screen. Each is a whole Strander with its own tabs, panels, way back and terminals, over the same records. Where it begins stands in the address of its page,
  `app/start/window-start.ts`. New ways to open a record get this entry too.
- **The next launch opens every window again** that was open at the end, each in its place, and none that the person closed. `window/open_windows.rs` keeps which, `windows.json`, and the page of each what is open in it,
  `components/window-storage/`: its projects, tabs, sides and panels, under the label of the window. What only one window should remember goes there, and what holds for the Mac, such as the theme, under a plain key. Among several windows each
  comes back with what was on its screen. One alone begins with Home, and has its tabs. One that was for a workspace alone is so again. What is gone by then is left out. Terminals, the way back and what ran do not come back.
- **To close one of several windows ends it**, once everything in it is saved, `app/start/closing-window.tsx`. Strander asks first when something would be lost: what could not be saved, a comment that was not
  sent, or a program in one of its terminals. A new thing that a page alone holds is asked for there.
- **⌘W** closes the tab on screen or the terminal, and the window where no tab is open. With two sides it closes the one in use when that has no tab open. The menu bar has ⇧⌘W for the window, `src-tauri/src/window/menu`, because the page hears of ⌘W first.
- **Back and forward** lead through the places that the person was at, `app/places/history.ts`: whatever has a tab, a home page, and another line of a file that the search led to. ⌘[ and ⌘]
  do it everywhere, also in code, and so do the arrows in the title bar, which the person can take out in the menu of the gear. `use-places.ts` adds a
  place by itself however somebody got there, so a new way to open something needs nothing for it. A closed tab opens again, and a page is scrolled as it was. What was deleted
  is passed by: a new kind of tab says in `is-gone.ts` of `app/frame/shown/` when it is gone. The way ends with the launch, and each workspace has its own.
- **To close the last window ends nothing on a Mac**, `window/closing/last_window`: the window is hidden with its page, so the terminals, the agents and what is open go on. A click on
  the icon in the Dock brings it back as it was, also to full screen, and only Quit ends the app. A page that nobody sees is never put to sleep by the system, because a program whose terminal nobody
  reads waits. Elsewhere there is no Dock, so the app ends with its last window.
