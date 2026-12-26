import { useState } from "react";

interface Place {
  /** The id of the project on screen, or nothing for the workspace's home. */
  readonly projectId?: string;
  /** The id of the item on screen, or nothing for the project's home. */
  readonly itemId?: string;
}

/** Where the window is, and the items that have a tab in each project. Both last as long as the window. */
export function usePlaces() {
  const [place, setPlace] = useState<Place>({});
  const [tabs, setTabs] = useState<Readonly<Record<string, readonly string[]>>>(
    {},
  );
  const { projectId } = place;
  const open = projectId ? (tabs[projectId] ?? []) : [];

  return {
    ...place,
    /** The ids of the open project's tabs, in their order. */
    tabs: open,

    goTo: (projectId?: string) => setPlace({ projectId }),

    /** Goes to an item of the open project, in a tab of its own. */
    openItem(itemId: string) {
      if (!projectId) return;
      if (!open.includes(itemId))
        setTabs({ ...tabs, [projectId]: [...open, itemId] });
      setPlace({ projectId, itemId });
    },

    /** Closes a tab. The one on screen gives its place to its neighbour, or to the project's home. */
    closeItem(itemId: string) {
      if (!projectId) return;
      const at = open.indexOf(itemId);
      const left = open.filter((other) => other !== itemId);
      setTabs({ ...tabs, [projectId]: left });
      if (place.itemId === itemId)
        setPlace({ projectId, itemId: left[Math.min(at, left.length - 1)] });
    },
  };
}
