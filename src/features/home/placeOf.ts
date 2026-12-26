import type { Project } from "../../ipc/types/Project";
import type { RecentItem } from "../../ipc/types/RecentItem";

/** The name of the project that an item is in, or nothing until the projects are read. */
export const placeOf = (
  { projectId }: RecentItem,
  projects: readonly Project[] = [],
) =>
  projectId === null
    ? "Personal"
    : projects.find(({ id }) => id === projectId)?.details.name;
