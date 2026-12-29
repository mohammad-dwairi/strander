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

- **A record of another workspace is not found.** Every one but a workspace is reached only through the id of its workspace.
- **The oldest workspaces have the id of their first project.** What holds both, such as a list or a map, never tells them apart by the id alone: two rows with one key
  freeze the window in a release.
- **Personal is only the person's.** It cannot be renamed, deleted or shared, and there is never a second one. What is for the person alone is there and nowhere else: the scratches and the
  reminders. The person sees it as Home, and the core and the AI apps call it Personal.
- **A workspace is entered from Home**, and to press one always asks in which window it opens. There is no switcher.
- **A window of a workspace is for that one alone**: it never shows another. What leads elsewhere from it goes to the window that has it, or opens one.
- **Home stays calm.** The page of any other workspace is livelier. A part with nothing in it is not drawn. Never add a count, a card or a control that repeats one of the bars.
- **The person arranges the page**: a new part goes into `records/workspace/parts/`. What Home is for, the line to write in, the workspaces and the reminders, always stays on it.
- **How the work goes is for the person to see how things stand** and never to compare people: add no goal, streak or ranking. The core counts it out of what is kept anyway, and nobody writes
  it. The person and AI apps are told apart, and never by colour alone. A day that is pressed is shown in Activity, and never in a panel of its own.
- **A new project is made in the workspace**, never from inside a project.
- **What leads to another project asks first**, `openElsewhere`: a link, a live part, what was found, a pin and what an app does. Whoever names a project itself is not asked.
- **Each change of an app can be undone in Activity**, as long as nothing newer is lost by it. What an app created is not offered to be undone once somebody else built on it, because their part
  would go with it.
- **A page has 6 announcements and 12 pins at most**, so that they stay worth reading. Home has no announcements, because nobody else is there.
- **A pin belongs to nobody**, so it changes no revision, and it goes with what it is of.
