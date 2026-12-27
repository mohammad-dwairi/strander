import type { Activity } from "../../ipc/types/Activity";
import type { ActivityOfPlace } from "../../ipc/types/ActivityOfPlace";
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

const list = new Intl.ListFormat("en-GB");

function partWords(place: ActivityOfPlace, parts: readonly string[]) {
  if (place.in === "ticket") {
    const names = parts.flatMap((part) => ticketParts[part] ?? []);
    return names.length > 0 && names.length < 4
      ? `Changed the ${list.format(names)} of ${place.name}`
      : `Changed ${place.name}`;
  }
  if (place.kind === "plan") {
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
  const name = place.in === "ticket" ? place.name : "it";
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
      return `Commented on ${name}`;
    case "add-criterion":
      return `Added a criterion to ${name}`;
    case "change-criterion":
      return `${did.isDone ? "Ticked" : "Unticked"} “${did.text}”`;
    case "link":
      return `Linked ${name}`;
    case "unlink":
      return `Removed a link of ${name}`;
  }
}

/** What goes for good when it is undone, or nothing for what can be done again. */
export function deletedByUndo({ did, place }: Activity) {
  switch (did.do) {
    case "create":
      return `“${place.title}”`;
    case "comment":
      return "this comment";
    case "add-criterion":
      return "this criterion";
  }
}

/** Whether something can be read before and after it. The cards of a canvas cannot. */
export const hasTexts = ({ did, place }: Activity) =>
  did.do === "change" &&
  !(place.in === "item" && place.kind === "canvas") &&
  (place.in === "item" ||
    did.parts.some((part) => part === "title" || part === "description"));

/**
 * What the list shows of all that was done: what the person did to one thing in a row is one line, and so is a thing with
 * what an app put into it right after it had created it.
 */
export function shownOf(all: readonly Activity[]): Activity[] {
  return all.filter((one, at) => {
    const newer = all[at - 1];
    if (one.app === null)
      return newer?.app !== null || newer.place.id !== one.place.id;
    return !isPartOfCreating(all, at);
  });
}

function isPartOfCreating(all: readonly Activity[], at: number) {
  const { app, place, did, undoneBy } = all[at];
  if (undoneBy !== null || !["change", "add-criterion"].includes(did.do))
    return false;
  for (const older of all.slice(at + 1)) {
    if (older.app !== app || older.place.id !== place.id) return false;
    if (older.did.do === "create") return older.undoneBy === null;
    if (!["change", "add-criterion"].includes(older.did.do)) return false;
  }
  return false;
}
