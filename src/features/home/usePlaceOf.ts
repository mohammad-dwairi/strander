import type { Project } from "../../ipc/types/Project";
import { useWorkspaceName } from "../workspaces/queries";

/**
 * Gives the name of the project that something is in, or that of the workspace for what is in none, and nothing until
 * these are read.
 */
export function usePlaceOf(
  workspaceId: string,
  projects: readonly Project[] = [],
) {
  const name = useWorkspaceName(workspaceId);
  return ({ projectId }: { readonly projectId: string | null }) =>
    projectId === null
      ? name
      : projects.find(({ id }) => id === projectId)?.details.name;
}
