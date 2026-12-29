---
paths:
  - "src/**/*.{ts,tsx,css}"
---

# The page

- **Each layer imports only itself and those before it**: `styles`, `ipc`, `components`, `records`, `features`, `app`. A folder of a layer is imported by its
  alias, such as `@records/tracker`, and what is in the same one by a relative way. `ipc` alone talks to the core, and in `records` only `queries/`
  calls it. A component knows no record.
- **A file of the page** has one component or one task. A component is `export const Name: FC<NameProps>`. What a view does without drawing goes into a
  hook or a plain function beside it, and a part of it that has its own conditions is a component beside it.
- **A worker has no window**, so nothing that it imports may ask for one, not even another line of the same front door.
- **What one window changes, the others read again.** `call` in `src/ipc/commands.ts` tells them after each command that changes a record: a new command whose name does not say
  that it only looks needs nothing for it, and one that changes nothing goes into `quiet` there. What is typed in one is never written over by another: a save names its revision, as everywhere.
- **An error** reaches the page as a kind, a stable code and a message. The page words it from the code, in
  `records/words/error-words.ts`.

## Controls

- **Spaces are the same everywhere.** Between an icon and its words there are 6 in a control, a tab and a tree, 8 in a list and
  a menu, and 12 after the mark of a project. The rows of every tree are 24 high, and 16 further in for each level. What stands
  in a panel begins where its title does. The pages of a project are one column of 680. What creates something in a list is a
  "+" at the end of its title.
- **Icons have the sizes of IntelliJ.** The bars around the panels have those of 20, `LargeIcon`, in buttons of 30, and at the
  sides 40 from one to the next. Everything within a panel has those of 16, `Icon`, in buttons of 26.
- **An icon at the left changes the panel beside it, and nothing else.** What is open stays open until the person opens
  something else, and to open something leaves the panel as it is.
- **Always in sight is what a person uses often.** What is done seldom to an item, such as to delete it, is
  in the `MoreMenu` of its page. What is about the open project is in the menu of the gear, as is what the page of a workspace shows, and
  nowhere else: no page, list or tab offers to edit or to delete a project. Most people of an organisation will only read
  one, so its page has to make sense without. Before a project is deleted, the person types its name.
- **Every list can be long, and a person may see only a part of it.** A workspace can be a whole organisation, with
  hundreds of projects. So the contents, a menu and a project's home page show the few that the person needs now and lead
  to a page with all, `components/lists/list-page/`, which is searched by typing. A list on Home that has them all keeps its
  height and draws the rows in sight alone. A choice among records is searched too. The
  projects are never listed in the contents. These have every item of what is open, because a person looks for one where
  they put it, and draw the rows in sight alone. Show and count only what the core gave.
  There are no teams, roles or permissions yet: add no control or empty place for them.
- **The order of tabs is the person's own.** `components/controls/tab-order/` gives it to every row of tabs, so that all of them
  move alike: with the pointer, where a line shows the spot, with ⌥⌘← and ⌥⌘→ on a tab, and from the menu of a tab. What a
  drop would not change is not offered. A new row of tabs takes it too. The tab of a project's home page stays the first.
  All of them keep their order at the next launch.
- **Before something is deleted**, Strander says what goes, and then "This can’t be undone.", in these words each time. What goes to the Trash of the Mac can be put back, and says that.
- **A view has one button that is filled**, for what a person comes to do there.
- **The buttons of a form, a dialog or an empty panel** stand in `components/controls/button/buttons.tsx`: at both ends, the main one last, at the
  right, and "Cancel" or what does more at the left. In a narrow place they fill the width, one alone too. A `Banner` does the same with its own.
- **Behaviour of controls** comes from React Aria Components, but for the menu of "/" and the search, whose rows come later.

## Colours and themes

- **Colours** come from `src/styles/tokens.css` and `src/styles/code-themes.css` alone. A new pair of ink and ground goes into
  `contrast.test.ts`, which checks it in both themes.
- **A project gives its colour** to what is chosen and what can be pressed: `--action`, `--accent` and `--bg-row-selected`, by
  `data-project` on the page. A new project is blue, and the person chooses another colour in
  its settings alone. Home and the workspace have Strander's own blue. What has a meaning keeps its colour in every
  project, such as `--under-way`, the kinds and Git's. The red one is nearer to clay there, so that nothing looks like a button that
  deletes. A new colour of projects gets its rules at the end of `tokens.css`, and a line in `contrast.test.ts`.
- **The app is dark or light**, or as the Mac is. The person chooses it in the menu of the gear, and it is dark until then.
  `components/appearance/` keeps the choice on this Mac and writes it on the page as `data-theme`, beside what the person chose for documents. `public/first-theme.js` does the same
  before the first drawing, so that no launch flashes in the other theme. No component asks for the
  theme but the terminal, which takes its colours as values, and the icons of files, some of which have a light picture.
- **A theme of code** is chosen beside it, `data-code`: Strander's own, or one that many know, each for a dark and for a light app.
  It has the ground of the editor and the words on it. One that others made keeps their colours, also faint ones. A new one
  is a line in `appearance.ts` and two rules in `code-themes.css`.

## Keys

- **The keymap** is the person's own, `components/keymap/`. `actions.ts` lists everything that keys do, with the keys of IntelliJ on a Mac wherever it has the
  same action: a new action takes those too. What Strander had before stays as the second keys where nothing else needs them. The person sees and changes them under
  "Keyboard shortcuts…" in the menu of the gear, `features/keymap/`. Only what they changed is kept, on this Mac. Keys that another action has in the same place are never taken in
  silence: Strander names it and asks. What sends something away or loses it, such as Push, gets no keys by itself unless a question comes first.
- **Nothing else names keys.** A view says what it does for an action with `useKeys`, and an element names the place it is with `data-keys`, such as `code` or `canvas`: the innermost
  place comes first, and then what the keys do everywhere. A button, a menu and a tooltip name the action, `keysOf`, so they always show the keys of the person. What no person can change,
  such as Return in a list, is `fixed` in `actions.ts` or `fixedKeys` in a menu. The keys that these rules name are the ones from the start.
