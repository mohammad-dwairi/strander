import { useState } from "react";

interface Place {
  /** The id of the project on screen, or nothing for the workspace itself. */
  readonly projectId?: string;
  /** The id of the item on screen, or of the page with all of a kind, or nothing for a home page. */
  readonly itemId?: string;
}

/** The key of the workspace's own tabs, which no project has as its id. */
const WORKSPACE = "";

/** Where the window is in a workspace, and the items and lists that have a tab in each project and in the workspace itself. */
export function usePlaces() {
  const [place, setPlace] = useState<Place>({});
  const [tabs, setTabs] = useState<Readonly<Record<string, readonly string[]>>>(
    {},
  );
  const { projectId } = place;
  const tabsOf = (project = WORKSPACE) => tabs[project] ?? [];

  return {
    ...place,
    /** The ids of the tabs of the open project, or of the workspace itself, in their order. */
    tabs: tabsOf(projectId),

    goTo: (projectId?: string) => setPlace({ projectId }),

    /** Goes to an item of a project, or to one of the workspace itself, in a tab of its own. */
    openItem(itemId: string, projectId?: string) {
      const open = tabsOf(projectId);
      if (!open.includes(itemId))
        setTabs({ ...tabs, [projectId ?? WORKSPACE]: [...open, itemId] });
      setPlace({ projectId, itemId });
    },

    /** Closes a tab. The one on screen gives its place to its neighbour, or to the home page. */
    closeItem(itemId: string) {
      const open = tabsOf(projectId);
      const at = open.indexOf(itemId);
      const left = open.filter((other) => other !== itemId);
      setTabs({ ...tabs, [projectId ?? WORKSPACE]: left });
      if (place.itemId === itemId)
        setPlace({ projectId, itemId: left[Math.min(at, left.length - 1)] });
    },
  };
}
