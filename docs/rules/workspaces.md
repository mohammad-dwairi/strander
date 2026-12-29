---
paths:
  - "src/features/{workspaces,home,activity,announcements,pins,projects}/**"
  - "src/records/{workspace,project,pulse,activity,announcement,pin}/**"
  - "src/app/title-bar/**"
  - "src/app/frame/ways/**"
  - "crates/core/src/records/{places,home}/**"
  - "crates/core/src/records/across/{activity,pulse}/**"
  - "src-tauri/src/commands/{workspace,home}/**"
---

# Home, workspaces and projects

- **A workspace is a tenant.** Every other record is in exactly one, and is reached only through the id of its workspace:
  a record of another workspace is not found. A project has a home page, and so has the workspace itself. From one launch to the
  next the page keeps the widths of the panels, whether the contents and Activity are shown and how the person arranged the page of each workspace, and of records their ids
  alone: that of the workspace that a window was in, those of the projects that were open last in each, those of all that has a tab, and that of the
  codebase that is open in each project. The id of a file is its way in its codebase.
- **Personal** is a workspace that everybody has, `Workspace::is_personal`, and that is only theirs. It has documents and
  projects like any other, and cannot be renamed, deleted or shared. The core makes it with the database, and there is never a
  second one. The person sees it as **Home**, the name that `useWorkspaces` gives it, and the core and the AI apps call it Personal. Any other workspace is the same, but could be shared one day. So what is for the person alone is in Personal and nowhere
  else: the scratches and the reminders. Never call what is in no project "personal": that is in the workspace itself, which has its name.
- **Strander starts at Home**, and a workspace is entered from there. To press one always asks in which window it opens, `features/workspaces/open-workspace.tsx`: in this one, in the place of Home,
  or in a new one. One that has a window of its own is gone to without a question. There is no switcher: in the same window the icon of Home at the left of the title bar leads back, and has a dot when a
  reminder is due. For who knows them, ⌃1 leads Home and ⌃2 to ⌃9 to the workspaces in their order, and the search finds one by its name. Neither asks. A workspace begins with its page, and what is open in it stays so while the person is in another one, until they quit.
- **A window of a workspace** is for that one alone, `isAlone`: it has no icon of Home and never shows another workspace. What leads elsewhere from it, such as those keys or a new scratch, leads to the window that
  has it, or opens one. The page tells the core whom its window is for, `note_window`, and `find_window` goes to one. `app/frame/ways/workspace-ways.ts` has all ways between workspaces.
- **The page of a workspace**, `features/home/`, stays calm. That of Personal is Home, `personal-page.tsx`, to start a day with. Any other workspace has `workspace-page.tsx`, which is livelier. Each has three zones: the
  top, which stays, has the day and the line to write down what comes to mind, or the name and the announcements on a cover. Below it is the board with the parts of the page, and at the bottom a bar that is
  there only while the page is arranged. A part with nothing in it is not drawn, and neither
  are the tabs: the page of a workspace has nothing to do with them, and what is open stays open meanwhile. At its left the contents, under the name of the
  workspace, have what is in no project. At its right Activity has the items that were changed last in the whole workspace.
  Both can be hidden. Never add a count, a card or a control that repeats one of the bars.
- **The person arranges the parts**, `home/board/`: by dragging, with the menu of the right button, or with the arrow keys on a grip, after "Arrange this page…" in the menu of the gear. Nothing in a part can be pressed meanwhile.
  `records/workspace/parts/` lists the parts with how each page begins, and keeps their order, their sizes and what is off the page for each workspace on this Mac. A new part goes in there, and then
  stands at the end of a page that was arranged before. What is off the page is kept in `hidden-parts` as 0.1.0 wrote it, so never change what that means. The workspaces and the reminders always stay on Home.
- **A part has three sizes**: small is one column of three, medium two, large the whole row. The first two are as high as each other. A larger one shows more or shows it differently, and is never the same with more
  room around it. What does not fit in a small or a medium one scrolls in it, or a press leads to all of it, so that nothing is out of reach. In a narrow window all are as wide as the page.
- **How the work goes** is counted by the core out of what is kept anyway, `records/across/pulse/`, and nobody writes it: what was done on each day of the last 13 weeks, the tickets that were finished, the
  running sprints, how far each project is, and what is late. The page says when each day began, so a day is that of the Mac. Changes are kept for 90 days, so nothing goes further back. What was taken back does not
  count. The person and AI apps are told apart, and never by colour alone. A press on a day shows that day in Activity at the right,
  and never in a panel of its own, `showDay` in `use-panels.ts`, until the person wants all of it or hides that. The list has what Activity always has, so it says that small steps are only counted. It is for the person to see how things stand and never to compare people: add no goal, streak or ranking.
- **What needs the person** on the page of a workspace is what an AI app asks there and the tickets whose day has come. A press leads to it. Everything else that happened is in Activity alone.
- **The cable on the cover** has a strand for each card of the first row, in the colour of its project. It is decoration like that of a document, and is there only
  where three cards stand beside each other right below the cover: while Projects is the first part, large, and the page is not arranged.
- **A new project is made in the workspace**, never from inside a project: from Home, or from the page with all projects. The
  "+" of the contents, which ⌘N opens too, offers what can be created in what is open. Outside of Personal it has that under the name of the
  place, and below it, under "In Home", a scratch and a reminder. The title bar has none.
- **What leads to another project asks first**, `openElsewhere` in `app/frame/ways/item-ways.ts`: a link, a live part, what was found, a pin and what an app does. Whoever names a project itself, in the title
  bar, its tab or a list of projects, is not asked, nor is whoever goes back or forward, or is on Home, which is the page of all projects.
- **Activity** has what was done last, `features/activity/`, by the person and by AI apps, and is at the right: on Home that of the whole
  workspace, and in a project that of the project, where it takes turns with the details. What the person did to one thing in a row is one line.
  Each change of an app can be undone there, as long as nothing newer is lost by it, and "Show changes" has the text before and after.
  What an app created is not offered to be undone once somebody else built on it, because their part would go with it.
  When an app takes back what it had created, one line stays that says so and what kind of thing it was, without its name.
- **An announcement** is what everybody should see first, `features/announcements/`: a title and a short text at
  the top of a home page, that of a project or a workspace, until somebody deletes it. Home has none, because nobody else is there. Its ground is a quiet tint of the project's colour. It is made from the "+" of the contents, and nothing is
  drawn where there is none. A page has 6 at most, so that they stay worth reading. Each keeps its author and its time.
- **Whatever is kept in Strander can be pinned** to a home page, `features/pins/`: an item or a tracker, to that of its own project, to that of its workspace, or to
  both. On the page of a project it is above what was opened last and below the announcements, and on that of a workspace it is a part like the others. The pins keep their order. It is pinned and unpinned from any menu of it, and
  its tile has one with the right button. A page has 12 at most. A pin belongs to nobody, so it changes no revision, and it goes with what it is of.
