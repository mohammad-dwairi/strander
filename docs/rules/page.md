---
paths:
  - "src/**/*.{ts,tsx,css}"
---

# The page

- **Each layer imports only itself and those before it**: `styles`, `ipc`, `components`, `records`, `features`, `app`. A component knows no record. The tests say what is wrong.
- **A file of the page** has one component or one task. What a view does without drawing goes into a hook or a plain function beside it.
- **A new command that changes nothing** goes into `quiet` in `src/ipc/commands.ts` when its name does not say so. All others make every window read again.
- **What is typed in one window is never written over by another**: a save names its revision.

## Controls

- **Spaces are the same everywhere.** Between an icon and its words there are 6 in a control, a tab and a tree, 8 in a list and
  a menu, and 12 after the mark of a project. The rows of every tree are 24 high, and 16 further in for each level. What stands
  in a panel begins where its title does. The pages of a project are one column of 680. What creates something in a list is a
  "+" at the end of its title. Among cards it is a dashed card after the last one.
- **Icons have the sizes of IntelliJ**: in the bars around the panels `LargeIcon`, of 20 in buttons of 30, and within a panel `Icon`, of 16 in buttons of 28.
- **An icon at the left changes the panel beside it, and nothing else.** To open something leaves the panel as it is.
- **Always in sight is what a person uses often.** What is done seldom to an item is in the `MoreMenu` of its page. What is about the open project is in the menu of the gear, and
  nowhere else, but its instructions for AI: most people of an organization will only read one.
- **Every list can be long**: a workspace can be a whole organization, with hundreds of projects. So a page or a menu shows the few that the person needs now and leads to a
  page with all, which is searched by typing. The projects are never listed in the contents. Show and count only what the core gave.
- **The order of tabs is the person's own**, at the next launch too. A new row of tabs takes `components/controls/tab-order/`.
- **Before something is deleted**, Strander says what goes, and then "This can’t be undone.", in these words each time. Before a project is deleted, the person types its name.
- **A view has one main button**, for what a person comes to do there. It is the last one, at the right, but in Commit the first. It is calm, and filled with its colour only where a dialog asks.
- **A button has no three dots.** In a menu they say that a question comes. What deletes is last in its menu, and red.
- **Behaviour of controls** comes from React Aria Components, but for the menu of "/" and the search, whose rows come later.

## Colours and themes

- **Colours** come from `src/styles/tokens.css` and `src/styles/code-themes.css` alone. A new pair of ink and ground goes into `contrast.test.ts`.
- **A project gives its colour** to what is chosen and what can be pressed. What has a meaning keeps its colour in every project, such as `--under-way`, the kinds and Git's.
  Nothing may look like a button that deletes, so the red of a project is nearer to clay there.
- **No component asks for the theme** but the terminal, which takes its colours as values, and the icons of files. The app is dark until the person chooses.
- **A theme of code that others made keeps their colours**, also faint ones.

## Keys

- **A new action takes the keys that IntelliJ has for it on a Mac.** What sends something away or loses it, such as Push, gets no keys by itself unless a question comes first.
- **Nothing but `components/keymap/actions.ts` names keys.** A view says what it does for an action with `useKeys`, and a button, a menu and a tooltip name the action, `keysOf`, because
  the person can change its keys. Keys that another action has are never taken in silence.
