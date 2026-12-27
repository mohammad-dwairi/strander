import type { Project } from "../../ipc/types/Project";

/** The name of the project that something is in, or nothing until the projects are read. */
export const placeOf = (
  { projectId }: { readonly projectId: string | null },
  projects: readonly Project[] = [],
) =>
  projectId === null
    ? "Personal"
    : projects.find(({ id }) => id === projectId)?.details.name;
