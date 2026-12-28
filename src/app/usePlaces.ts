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

/** What a project, or the workspace itself, has open. It stays while the person is in another project. */
interface Place {
  /** The ids of what has a tab, in their order: an item, a file, a tracker, a ticket or a page with all of a kind. */
  readonly tabs: readonly string[];
  /** The one of them on screen, or nothing for the home page. */
  readonly itemId?: string;
}

/** The key of the workspace's own place, which no project has as its id. */
const WORKSPACE = "";
const nowhere: Place = { tabs: [] };
/** With the item on screen, in a tab at the end when it has none yet. */
const withItem = ({ tabs }: Place, itemId: string): Place => ({
  tabs: tabs.includes(itemId) ? tabs : [...tabs, itemId],
  itemId,
});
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
    places: itemId
      ? { [projectId ?? WORKSPACE]: withItem(nowhere, itemId) }
      : {},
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
    return { ...others, [WORKSPACE]: firstId ? withItem(own, firstId) : own };
  });
  const placeOf = (project = WORKSPACE) => places[project] ?? nowhere;
  const [history, setHistory] = useState(
    () => before?.history ?? historyFrom({}),
  );
  const here: Stop = { projectId, itemId: placeOf(projectId).itemId };
  // Whatever led to another place, it is one more. A step back or forward is at its place already.
  if (!isSamePlace(history.stops[history.at], here))
    setHistory(goneTo(history, here));
  useEffect(
    () => all.keep(workspaceId, { projectId, projectIds, places, history }),
    [all, workspaceId, projectId, projectIds, places, history],
  );
  const change = (project = WORKSPACE, by: (place: Place) => Place) =>
    setPlaces((places) => ({
      ...places,
      [project]: by(places[project] ?? nowhere),
    }));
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

  /** Shows an item, in a tab at the end when it has none yet, or the home page. */
  const showItem = (itemId?: string, project?: string) => {
    change(project, (place) =>
      itemId === undefined ? { tabs: place.tabs } : withItem(place, itemId),
    );
    show(project);
  };

  return {
    projectId,
    /** The projects that have a tab, in the order of the tabs. */
    projectIds,
    ...placeOf(projectId),

    /** Goes to a project, or to the workspace itself, where the person left it. */
    goTo: show,

    /** Goes to the home page of what is on screen. */
    goHome: () => change(projectId, ({ tabs }) => ({ tabs })),

    /** Goes to the home page of a project, or to that of the workspace itself. */
    goHomeOf: (project?: string) => showItem(undefined, project),

    /** Goes to an item of a project, or to one of the workspace itself, in a tab of its own. */
    openItem: (itemId: string, project?: string) => showItem(itemId, project),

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
     * Closes tabs. The one on screen gives its place to its neighbour, or to the home page. More than one goes at once
     * when what they show is deleted. Gives the id of the item that comes on screen for the closed one, if any does.
     */
    closeItems(ids: readonly string[]) {
      const closed = ({ tabs, itemId }: Place): Place => {
        const left = tabs.filter((id) => !ids.includes(id));
        const isGone = itemId !== undefined && ids.includes(itemId);
        return {
          tabs: left,
          itemId: isGone ? neighbour(tabs, left, itemId) : itemId,
        };
      };
      const now = placeOf(projectId);
      const next = closed(now).itemId;
      change(projectId, closed);
      return next === now.itemId ? undefined : next;
    },

    /** Puts a tab before another one, or at the end when that is null. */
    moveItem: (id: string, beforeId: string | null) =>
      change(projectId, (place) => ({
        ...place,
        tabs: moved(place.tabs, id, beforeId),
      })),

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

/** The tab that takes the place of a closed one: the next one, or else the one before it. */
const neighbour = (
  tabs: readonly string[],
  left: readonly string[],
  closed: string,
): string | undefined => left[Math.min(tabs.indexOf(closed), left.length - 1)];
