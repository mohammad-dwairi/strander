import { keepOfWindow, readOfWindow } from "../../components/window-storage";
import type { WindowStart } from "../../ipc/types/window-start";
import { type History, historyFrom } from "./history";
import {
  itemIn,
  nowhere,
  opened,
  type Place,
  placeFrom,
  tabsIn,
  textsIn,
} from "./sides";

/** The key of the workspace's own place, which no project has as its id. */
export const WORKSPACE = "";

const keyOf = (workspaceId: string) => `open-in-${workspaceId}`;

/** What is open in a workspace, which the next launch opens again. */
interface Open {
  /** The project on screen, or nothing for the workspace itself. */
  readonly projectId?: string;
  readonly projectIds: readonly string[];
  readonly places: Readonly<Record<string, Place>>;
}

/** The same with the way that led there, when the person went to another workspace. */
interface Kept extends Open {
  readonly history: History;
  /** What had a tab at the end of the last launch. It can be gone by now. */
  readonly restored: ReadonlySet<string>;
}

/** Keeps what is open in this window for the next launch: ids alone, and of a file its way in its codebase. */
const keepOpen = (
  workspaceId: string,
  { projectId, projectIds, places }: Open,
) =>
  keepOfWindow(
    keyOf(workspaceId),
    JSON.stringify({ projectId, projectIds, places }),
  );

/** Has a window begin with one thing open, or with a home page. */
export const beginWith = ({ workspaceId, projectId, tabId }: WindowStart) =>
  keepOpen(workspaceId, {
    projectId: projectId ?? undefined,
    projectIds: projectId ? [projectId] : [],
    places: tabId ? { [projectId ?? WORKSPACE]: opened(nowhere, tabId) } : {},
  });

function readOpen(workspaceId: string): Open {
  let kept: Partial<Record<keyof Open, unknown>> = {};
  try {
    kept = (JSON.parse(readOfWindow(keyOf(workspaceId)) ?? "{}") ??
      {}) as typeof kept;
  } catch {
    // Nothing is open then.
  }
  const { projectId, projectIds, places } = kept;
  return {
    projectId: typeof projectId === "string" ? projectId : undefined,
    projectIds: textsIn(projectIds),
    places: Object.fromEntries(
      Object.entries(places ?? {}).flatMap(([id, place]) => {
        const read = placeFrom(place);
        return read ? [[id, read]] : [];
      }),
    ),
  };
}

/**
 * Keeps what is open in each workspace, also for the next launch. A window that `comesBack` has the same on its screen
 * again, and any other begins with Home.
 */
export function createKeptPlaces(comesBack: boolean) {
  const all = new Map<string, Kept>();
  const read = (workspaceId: string): Kept => {
    const { projectId, projectIds, places } = readOpen(workspaceId);
    const own = places[WORKSPACE] ?? nowhere;
    const open: Omit<Open, "projectIds"> = comesBack
      ? { projectId, places }
      : { places: { ...places, [WORKSPACE]: { ...own, isHome: true } } };
    const there = open.places[open.projectId ?? WORKSPACE] ?? nowhere;
    return {
      ...open,
      projectIds,
      history: historyFrom({
        projectId: open.projectId,
        itemId: itemIn(there),
      }),
      restored: new Set(Object.values(places).flatMap(tabsIn)),
    };
  };
  return {
    of: (workspaceId: string) => all.get(workspaceId) ?? read(workspaceId),
    keep(workspaceId: string, kept: Kept) {
      all.set(workspaceId, kept);
      keepOpen(workspaceId, kept);
    },
  };
}
