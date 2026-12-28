import type { Activity } from "../../ipc/types/Activity";
import type { ActivityOfPlace } from "../../ipc/types/ActivityOfPlace";
import type { PinPage } from "../../ipc/types/PinPage";
import type { TakenBack } from "../../ipc/types/TakenBack";
import { sectionWords } from "../items/kindWords";

/** The parts of a ticket, as its page names them. */
const ticketParts: Readonly<Record<string, string>> = {
  title: "title",
  description: "description",
  kind: "type",
  parentId: "parent",
  sprintId: "sprint",
  priority: "priority",
  labels: "labels",
  points: "points",
  due: "due date",
};

/** The parts of a project, a tracker, a folder, a reminder or an announcement. A reminder is a text, and has no name. */
const otherParts: Readonly<Record<string, string>> = {
  title: "name",
  description: "description",
  colour: "color",
  text: "text",
  day: "day",
  time: "time",
};

const takenBack: Readonly<Record<TakenBack, string>> = {
  project: "a project",
  folder: "a folder",
  plan: "a plan",
  document: "a document",
  canvas: "a canvas",
  page: "a page",
  scratch: "a scratch",
  item: "an item",
  reminder: "a reminder",
  announcement: "an announcement",
  tracker: "a tracker",
  sprint: "a sprint",
  story: "a story",
  task: "a task",
  bug: "a bug",
  epic: "an epic",
  subtask: "a subtask",
  ticket: "a tracker item",
  criterion: "a criterion",
  comment: "a comment",
  reviewcomment: "a comment of a review",
};

const pageWords: Readonly<Record<PinPage, string>> = {
  home: "Home",
  project: "the project’s home",
};

const list = new Intl.ListFormat("en-GB");

/** What something was done in is called, for a list of these. */
export const titleOf = (place: ActivityOfPlace, workspaceName = "") =>
  place.in === "workspace" ? workspaceName : place.title;

const idOf = (place: ActivityOfPlace) =>
  place.in === "workspace"
    ? undefined
    : place.in === "pull-request"
      ? place.title
      : place.id;

function partWords(place: ActivityOfPlace, parts: readonly string[]) {
  if (place.in === "ticket") {
    const names = parts.flatMap((part) => ticketParts[part] ?? []);
    return names.length > 0 && names.length < 4
      ? `Changed the ${list.format(names)} of ${place.name}`
      : `Changed ${place.name}`;
  }
  if (place.in !== "item") {
    const names = parts.flatMap((part) =>
      place.in === "announcement" && part === "title"
        ? part
        : (otherParts[part] ?? []),
    );
    if (names.length > 0 && names.join() !== "name")
      return `Changed the ${list.format(names)}`;
  } else if (place.kind === "plan") {
    const sections = parts.flatMap((part) =>
      part === "title"
        ? "the name"
        : ((sectionWords as Readonly<Record<string, string>>)[part] ?? []),
    );
    if (sections.length > 0 && sections.length < 4)
      return `Changed ${list.format(sections)}`;
  }
  return parts.length === 1 && parts[0] === "title"
    ? "Renamed it"
    : "Changed it";
}

/** What was done, in a few words: "Changed Steps" or "Moved PAY-12 to Doing". */
export function didWords({ did, place }: Activity) {
  const name =
    place.in === "ticket"
      ? place.name
      : place.in === "pull-request"
        ? `#${place.number}`
        : "it";
  switch (did.do) {
    case "create":
      return `Created ${name}`;
    case "change":
      return partWords(place, did.parts);
    case "move-to":
      return `Moved ${name} to ${did.column}`;
    case "reorder":
      return `Moved ${name} in its list`;
    case "comment":
      return place.in === "pull-request"
        ? `Drafted a comment on ${name}`
        : `Commented on ${name}`;
    case "add-criterion":
      return `Added a criterion to ${name}`;
    case "change-criterion":
      return `${did.isDone ? "Ticked" : "Unticked"} “${did.text}”`;
    case "link":
      return `Linked ${name}`;
    case "unlink":
      return `Removed a link of ${name}`;
    case "pin":
      return `Pinned ${name} to ${pageWords[did.page]}`;
    case "unpin":
      return `Unpinned ${name} from ${pageWords[did.page]}`;
    case "change-comment":
      return `Changed a comment on ${name}`;
    case "reword-criterion":
      return `Reworded a criterion of ${name}`;
    case "move-into":
      return did.folder === null
        ? `Moved ${name} to the top level`
        : `Moved ${name} into “${did.folder}”`;
    case "sort":
      return "Sorted by name";
    case "finish":
      return did.isDone ? "Marked it as done" : "Marked it as not done";
    case "use-sprints":
      return did.isOn ? "Turned on sprints" : "Turned off sprints";
    case "rename-column":
      return `Renamed a column to “${did.name}”`;
    case "create-sprint":
      return `Planned Sprint ${did.sprint}`;
    case "change-sprint":
      return `Changed Sprint ${did.sprint}`;
    case "start-sprint":
      return `Started Sprint ${did.sprint}`;
    case "finish-sprint":
      return `Finished Sprint ${did.sprint}`;
    case "take-back":
      return `Deleted ${takenBack[did.what]} that it had created`;
  }
}

/** What goes for good when it is undone, or nothing for what can be done again. */
export function deletedByUndo({ did, place }: Activity) {
  switch (did.do) {
    case "create":
      return `“${titleOf(place)}”`;
    case "comment":
      return "this comment";
    case "add-criterion":
      return "this criterion";
    case "create-sprint":
      return `Sprint ${did.sprint}`;
  }
}

/** Whether something can be read before and after it. */
export const hasTexts = ({ did, place }: Activity) =>
  did.do === "change" &&
  (place.in === "item" ||
    (place.in === "ticket" &&
      did.parts.some((part) => part === "title" || part === "description")));

/**
 * What the list shows of all that was done: what the person did to one thing in a row is one line, and so is a thing with
 * what an app put into it right after it had created it.
 */
export function shownOf(all: readonly Activity[]): Activity[] {
  return all.filter((one, at) => {
    const newer = all[at - 1];
    if (one.app === null)
      return newer?.app !== null || idOf(newer.place) !== idOf(one.place);
    return !isPartOfCreating(all, at);
  });
}

function isPartOfCreating(all: readonly Activity[], at: number) {
  const { app, place, did, undoneBy } = all[at];
  if (undoneBy !== null || !["change", "add-criterion"].includes(did.do))
    return false;
  for (const older of all.slice(at + 1)) {
    if (older.app !== app || idOf(older.place) !== idOf(place)) return false;
    if (older.did.do === "create") return older.undoneBy === null;
    if (!["change", "add-criterion"].includes(older.did.do)) return false;
  }
  return false;
}
