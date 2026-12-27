import { useState } from "react";
import { moved } from "../components/moved";
import { trackerTabAt } from "../features/trackers/places";
import { keepIds, keptIds } from "./keptIds";

/** What a project, or the workspace itself, has open. It stays while the person is in another project. */
interface Place {
  /** The ids of the items and of the pages with all of a kind that have a tab, in their order. */
  readonly tabs: readonly string[];
  /** The one of them on screen, or nothing for the home page. */
  readonly itemId?: string;
  /** The tab that was on screen last in the space that is not there now, or nothing for its home page. */
  readonly elsewhereId?: string;
}

/** Trackers have a row of tabs of their own, so that work and the texts about it stay apart. */
export type Space = "contents" | "trackers";
export const spaceOf = (id?: string): Space =>
  trackerTabAt(id) ? "trackers" : "contents";

/** Goes to a tab, or to the home page, and keeps what was on screen in the other space. */
const to = (place: Place, itemId?: string): Place => ({
  tabs: place.tabs,
  itemId,
  elsewhereId:
    spaceOf(itemId) === spaceOf(place.itemId)
      ? place.elsewhereId
      : place.itemId,
});

/** The key of the workspace's own place, which no project has as its id. */
const WORKSPACE = "";
const nowhere: Place = { tabs: [] };
const keyOf = (workspaceId: string) => `open-projects-${workspaceId}`;

/**
 * Where the window is in a workspace: the projects that have a tab, and what is open in each of them and in the
 * workspace itself. The projects are open again at the next launch.
 */
export function usePlaces(workspaceId: string) {
  /** The id of the project on screen, or nothing for the workspace itself. */
  const [projectId, setProjectId] = useState<string>();
  const [projectIds, setProjectIds] = useState(() =>
    keptIds(keyOf(workspaceId)),
  );
  const [places, setPlaces] = useState<Readonly<Record<string, Place>>>({});
  const placeOf = (project = WORKSPACE) => places[project] ?? nowhere;
  const change = (project = WORKSPACE, by: (place: Place) => Place) =>
    setPlaces((places) => ({
      ...places,
      [project]: by(places[project] ?? nowhere),
    }));
  const keep = (ids: readonly string[]) => {
    setProjectIds(ids);
    keepIds(keyOf(workspaceId), ids);
  };
  /** Shows a project, in a tab at the end when it has none yet, or the workspace itself. */
  const show = (project?: string) => {
    if (project && !projectIds.includes(project))
      keep([...projectIds, project]);
    setProjectId(project);
  };

  return {
    projectId,
    /** The projects that have a tab, in the order of the tabs. */
    projectIds,
    ...placeOf(projectId),

    /** Goes to a project, or to the workspace itself, where the person left it. */
    goTo: show,

    /** Goes to the home page of what is on screen. */
    goHome: () => change(projectId, (place) => to(place)),

    /**
     * Goes to a space of the open project, where the person left it. Without a tab in it that is `first`, or the home page,
     * which is one of the contents.
     */
    goToSpace: (space: Space, first?: string) =>
      change(projectId, (place) => {
        if (spaceOf(place.itemId) === space) return place;
        const { tabs, elsewhereId } = place;
        const id =
          space === "contents" ||
          (spaceOf(elsewhereId) === space && tabs.includes(elsewhereId!))
            ? elsewhereId
            : (tabs.findLast((id) => spaceOf(id) === space) ?? first);
        return id && !tabs.includes(id)
          ? to({ ...place, tabs: [...tabs, id] }, id)
          : to(place, id);
      }),

    /** Goes to an item of a project, or to one of the workspace itself, in a tab of its own. */
    openItem(itemId: string, project?: string) {
      change(project, (place) =>
        to(
          {
            ...place,
            tabs: place.tabs.includes(itemId)
              ? place.tabs
              : [...place.tabs, itemId],
          },
          itemId,
        ),
      );
      show(project);
    },

    /**
     * Closes tabs. The one on screen gives its place to its neighbour in the same space, or to the home page. More than
     * one goes at once when what they show is deleted.
     */
    closeItems: (ids: readonly string[]) =>
      change(projectId, (place) => {
        const { itemId, elsewhereId } = place;
        const tabs = place.tabs.filter((id) => !ids.includes(id));
        const left = { ...place, tabs };
        const isGone = (id?: string) => id !== undefined && ids.includes(id);
        const next = isGone(itemId)
          ? to(
              left,
              besideIn(place.tabs, tabs, itemId!) ??
                (spaceOf(itemId) === "trackers" ? elsewhereId : undefined),
            )
          : left;
        return isGone(elsewhereId) && next.elsewhereId === elsewhereId
          ? {
              ...next,
              elsewhereId: besideIn(place.tabs, tabs, elsewhereId!),
            }
          : next;
      }),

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

/** The same among the tabs of its own space. */
const besideIn = (
  tabs: readonly string[],
  left: readonly string[],
  closed: string,
) => {
  const isBeside = (id: string) => spaceOf(id) === spaceOf(closed);
  return neighbour(tabs.filter(isBeside), left.filter(isBeside), closed);
};
