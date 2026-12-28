import { useEffect, useState } from "react";
import { moved } from "../components/moved";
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
import { keepIds, keptIds } from "./keptIds";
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
  sideFor,
  tabsIn,
} from "./sides";

/** The key of the workspace's own place, which no project has as its id. */
const WORKSPACE = "";
const keyOf = (workspaceId: string) => `open-projects-${workspaceId}`;

/** What was open in a workspace when the person went to another one. */
interface Kept {
  readonly projectId?: string;
  readonly projectIds: readonly string[];
  readonly places: Readonly<Record<string, Place>>;
  readonly history: History;
}

/** A window that begins somewhere has that open and nothing else. */
function keptAt({ projectId: project, tabId }: WindowStart): Kept {
  const projectId = project ?? undefined;
  const itemId = tabId ?? undefined;
  return {
    projectId,
    projectIds: projectId ? [projectId] : [],
    places: itemId ? { [projectId ?? WORKSPACE]: opened(nowhere, itemId) } : {},
    history: historyFrom({ projectId, itemId }),
  };
}

/**
 * Keeps what is open in each workspace until Strander quits. A window that was opened beside another one has a `start`. It
 * keeps nothing for the next launch, which opens the first window alone.
 */
export function createKeptPlaces(start?: WindowStart) {
  const all = new Map<string, Kept>();
  if (start) all.set(start.workspaceId, keptAt(start));
  return {
    isBeside: start !== undefined,
    of: (workspaceId: string) => all.get(workspaceId),
    keep: (workspaceId: string, kept: Kept) => void all.set(workspaceId, kept),
  };
}

export type KeptPlaces = ReturnType<typeof createKeptPlaces>;

/**
 * Where the window is in a workspace: the projects that have a tab, and what is open in each of them and in the
 * workspace itself. The projects are open again at the next launch. With `firstId`, the person came for that item of the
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
    firstId ? undefined : before?.projectId,
  );
  const [projectIds, setProjectIds] = useState(() =>
    all.isBeside ? (before?.projectIds ?? []) : keptIds(keyOf(workspaceId)),
  );
  const [places, setPlaces] = useState<Readonly<Record<string, Place>>>(() => {
    const { [WORKSPACE]: own = nowhere, ...others } = before?.places ?? {};
    return { ...others, [WORKSPACE]: firstId ? opened(own, firstId) : own };
  });
  const placeOf = (project = WORKSPACE) => places[project] ?? nowhere;
  const [history, setHistory] = useState(
    () => before?.history ?? historyFrom({}),
  );
  const place = placeOf(projectId);
  const here: Stop = { projectId, itemId: itemIn(place) };
  // Whatever led to another place, it is one more. A step back or forward is at its place already.
  if (!isSamePlace(history.stops[history.at], here))
    setHistory(goneTo(history, here));
  useEffect(
    () => all.keep(workspaceId, { projectId, projectIds, places, history }),
    [all, workspaceId, projectId, projectIds, places, history],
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
  const keep = (ids: readonly string[]) => {
    setProjectIds(ids);
    if (!all.isBeside) keepIds(keyOf(workspaceId), ids);
  };
  /** Shows a project, in a tab at the end when it has none yet, or the workspace itself. */
  const show = (project?: string) => {
    if (project && !projectIds.includes(project))
      keep([...projectIds, project]);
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

    /** Forgets the places that are gone, so that no step leads to one. */
    forget(isGone: (stop: Stop) => boolean) {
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

    /** Puts a tab before another one of its side, or at the end when that is null. */
    moveItem: (id: string, at: 0 | 1, beforeId: string | null) =>
      change(projectId, (place) => movedWithin(place, id, at, beforeId)),

    /** Puts the tab of a project before another one, or at the end when that is null. */
    moveProject: (id: string, beforeId: string | null) =>
      keep(moved(projectIds, id, beforeId)),

    /**
     * Closes the tab of a project, with all that is open in it. The one on screen gives its place to its neighbour, or
     * to the workspace itself. Gives the id of the project that is then on screen.
     */
    closeProject(id: string) {
      const left = projectIds.filter((other) => other !== id);
      const next =
        projectId === id ? neighbour(projectIds, left, id) : projectId;
      keep(left);
      change(id, () => nowhere);
      setProjectId(next);
      return next;
    },
  };
}
