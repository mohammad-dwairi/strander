import { useState } from "react";
import { moved } from "../components/moved";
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
    goHome: () => change(projectId, ({ tabs }) => ({ tabs })),

    /** Goes to the home page of a project, or to that of the workspace itself. */
    goHomeOf(project?: string) {
      change(project, ({ tabs }) => ({ tabs }));
      show(project);
    },

    /** Goes to an item of a project, or to one of the workspace itself, in a tab of its own. */
    openItem(itemId: string, project?: string) {
      change(project, ({ tabs }) => ({
        tabs: tabs.includes(itemId) ? tabs : [...tabs, itemId],
        itemId,
      }));
      show(project);
    },

    /**
     * Closes tabs. The one on screen gives its place to its neighbour, or to the home page. More than one goes at once
     * when what they show is deleted.
     */
    closeItems: (ids: readonly string[]) =>
      change(projectId, ({ tabs, itemId }) => {
        const left = tabs.filter((id) => !ids.includes(id));
        const isGone = itemId !== undefined && ids.includes(itemId);
        return {
          tabs: left,
          itemId: isGone ? neighbour(tabs, left, itemId) : itemId,
        };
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
