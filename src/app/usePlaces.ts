import { useEffect, useState } from "react";
import { moved } from "../components/moved";
import { keepOfWindow, readOfWindow } from "../components/windowStorage";
import {
  goneTo,
  type History,
  historyFrom,
  isSamePlace,
  type Stop,
  stepped,
  withLine,
  without,
} from "./history";
import type { WindowStart } from "../ipc/types/WindowStart";
import {
  closed,
  goneToSide,
  itemIn,
  joined,
  movedAcross,
  movedWithin,
  neighbour,
  nowhere,
  opened,
  openedBeside,
  type Place,
  placeFrom,
  renamed,
  sideFor,
  tabsIn,
  textsIn,
} from "./sides";

/** The key of the workspace's own place, which no project has as its id. */
const WORKSPACE = "";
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

export type KeptPlaces = ReturnType<typeof createKeptPlaces>;

/**
 * Where the window is in a workspace: the projects that have a tab, and what is open in each of them and in the
 * workspace itself. All of it is open again at the next launch. With `firstId`, the person came for that item of the
 * workspace itself.
 */
export function usePlaces(
  workspaceId: string,
  all: KeptPlaces,
  firstId?: string,
) {
  const [before] = useState(() => all.of(workspaceId));
  /** The id of the project on screen, or nothing for the workspace itself. */
  const [projectId, setProjectId] = useState(
    firstId ? undefined : before.projectId,
  );
  const [projectIds, setProjectIds] = useState(before.projectIds);
  const [places, setPlaces] = useState<Readonly<Record<string, Place>>>(() => {
    const { [WORKSPACE]: own = nowhere, ...others } = before.places;
    return { ...others, [WORKSPACE]: firstId ? opened(own, firstId) : own };
  });
  const placeOf = (project = WORKSPACE) => places[project] ?? nowhere;
  const [history, setHistory] = useState(before.history);
  const { restored } = before;
  const place = placeOf(projectId);
  const here: Stop = { projectId, itemId: itemIn(place) };
  // Whatever led to another place, it is one more. A step back or forward is at its place already.
  if (!isSamePlace(history.stops[history.at], here))
    setHistory(goneTo(history, here));
  useEffect(
    () =>
      all.keep(workspaceId, {
        projectId,
        projectIds,
        places,
        history,
        restored,
      }),
    [all, workspaceId, projectId, projectIds, places, history, restored],
  );
  const change = (project = WORKSPACE, by: (place: Place) => Place) =>
    setPlaces((places) => {
      const place = by(places[project] ?? nowhere);
      // Home covers both sides, so none of the two is there for it alone.
      const isForHome =
        project === WORKSPACE && place.sides[0].itemId === undefined;
      return { ...places, [project]: isForHome ? joined(place, 0) : place };
    });
  /** Changes what is open here, and gives the id of the item that comes on screen in the side in use, if another one does. */
  const changeHere = (by: (place: Place) => Place) => {
    const next = itemIn(by(place));
    change(projectId, by);
    return next === here.itemId ? undefined : next;
  };
  /** Shows a project, in a tab at the end when it has none yet, or the workspace itself. */
  const show = (project?: string) => {
    if (project && !projectIds.includes(project))
      setProjectIds([...projectIds, project]);
    setProjectId(project);
  };

  /** The home page of a project is a tab of its first side. Home is a page of its own, over all that is open. */
  const home = (project?: string) => (place: Place) =>
    project
      ? {
          ...place,
          sides: [{ tabs: place.sides[0].tabs }, place.sides[1]] as const,
          at: 0 as const,
        }
      : { ...place, isHome: true };
  /** Shows an item, in a tab at the end when it has none yet, or the home page. */
  const showItem = (itemId?: string, project?: string, at?: 0 | 1) => {
    change(
      project,
      itemId === undefined
        ? home(project)
        : (place) => opened(place, itemId, at),
    );
    show(project);
  };

  return {
    projectId,
    /** The projects that have a tab, in the order of the tabs. */
    projectIds,
    /** What is on screen in the side in use, or nothing for the home page. */
    itemId: here.itemId,
    /** Whatever has a tab, on any side. */
    tabs: tabsIn(place),
    /** The one side of the page, or both. */
    sides: place.sides,
    /** Which of them is in use. */
    at: place.at,

    /** Whether a project was open already when the window began. */
    wasOpen: (project?: string) =>
      project !== undefined && before.projectIds.includes(project),

    /** Goes to a project, or to the workspace itself, where the person left it. */
    goTo: show,

    /** Goes to the home page of what is on screen. */
    goHome: () => change(projectId, home(projectId)),

    /** Goes to the home page of a project, or to that of the workspace itself. */
    goHomeOf: (project?: string) => showItem(undefined, project),

    /**
     * Goes to an item of a project, or to one of the workspace itself, in a tab of its own: on a side that is asked for, or
     * else where it is in sight or has a tab, or on the side in use.
     */
    openItem: (itemId: string, project?: string, at?: 0 | 1) =>
      showItem(itemId, project, at),

    /** Shows an item on the other side, which is there from then on. */
    openBeside: (itemId: string) =>
      change(projectId, (place) => openedBeside(place, itemId)),

    /** The side that something of what is open is shown on. */
    sideFor: (itemId?: string) => (itemId ? sideFor(place, itemId) : 0),

    /** Goes to one of the two sides. */
    goToSide: (at: 0 | 1) =>
      change(projectId, (place) => goneToSide(place, at)),

    /** Moves a tab to the other side, before another one there, or to the end when that is null. */
    moveAcross: (id: string, from: 0 | 1, beforeId?: string | null) =>
      change(projectId, (place) => movedAcross(place, id, from, beforeId)),

    /** Closes one of two sides. Its tabs go to the other one. Gives the same as `closeItems`. */
    closeSide: (at: 0 | 1) => changeHere((place) => joined(place, at)),

    /** The place that the person was at before this one, and the one that they came back from. */
    back: history.stops[history.at - 1] as Stop | undefined,
    forward: history.stops[history.at + 1] as Stop | undefined,

    /** Goes back or forward. A tab that was closed meanwhile is open again. */
    step(by: -1 | 1) {
      const to = history.stops[history.at + by];
      if (!to) return;
      setHistory((history) => stepped(history, by));
      showItem(to.itemId, to.projectId);
    },

    /** Keeps the line of a file that the person is on, before they leave it. */
    keepLine: (line?: number) =>
      setHistory((history) => withLine(history, line)),

    /** Goes to another line of the file on screen, which is a place of its own. */
    goToLine: () => setHistory((history) => goneTo(history, here)),

    /** Forgets what is gone, so that no step leads to it, and closes the tabs of it that the last launch had. */
    forget(isGone: (stop: Stop) => boolean) {
      const gone = tabsIn(place).filter(
        (itemId) => restored.has(itemId) && isGone({ projectId, itemId }),
      );
      if (gone.length > 0) change(projectId, (place) => closed(place, gone));
      if (history.stops.some((stop, at) => at !== history.at && isGone(stop)))
        setHistory(without(history, isGone));
    },

    /**
     * Closes tabs, on one side, or on both when what they show is gone. The one on screen gives its place to its neighbour,
     * or to the home page, and a side without any tab is closed.
     * Gives the id of the item that comes on screen in the side in use, if another one does.
     */
    closeItems: (ids: readonly string[], at?: 0 | 1) =>
      changeHere((place) => closed(place, ids, at)),

    /**
     * Closes tabs whose files the person deleted, wherever they are, so that no step leads to them either.
     * Gives the same as `closeItems`.
     */
    closeGone(isGone: (id?: string) => boolean) {
      const next = closed(place, tabsIn(place).filter(isGone));
      setPlaces({ ...places, [projectId ?? WORKSPACE]: next });
      const itemId = itemIn(next);
      const now = { projectId, itemId };
      setHistory(
        without(
          isSamePlace(here, now) ? history : goneTo(history, now),
          (stop) => isGone(stop.itemId),
        ),
      );
      return itemId === here.itemId ? undefined : itemId;
    },

    /** Gives tabs of what is on screen other ids, because what they show has another name. */
    renameItems(nameOf: (id: string) => string) {
      change(projectId, (place) => renamed(place, nameOf));
      setHistory(({ stops, at }) => ({
        stops: stops.map((stop) =>
          stop.itemId ? { ...stop, itemId: nameOf(stop.itemId) } : stop,
        ),
        at,
      }));
    },

    /** Puts a tab before another one of its side, or at the end when that is null. */
    moveItem: (id: string, at: 0 | 1, beforeId: string | null) =>
      change(projectId, (place) => movedWithin(place, id, at, beforeId)),

    /** Puts the tab of a project before another one, or at the end when that is null. */
    moveProject: (id: string, beforeId: string | null) =>
      setProjectIds(moved(projectIds, id, beforeId)),

    /**
     * Closes the tab of a project, with all that is open in it. The one on screen gives its place to its neighbour, or
     * to the workspace itself. Gives the id of the project that is then on screen.
     */
    closeProject(id: string) {
      const left = projectIds.filter((other) => other !== id);
      const next =
        projectId === id ? neighbour(projectIds, left, id) : projectId;
      setProjectIds(left);
      change(id, () => nowhere);
      setProjectId(next);
      return next;
    },
  };
}
