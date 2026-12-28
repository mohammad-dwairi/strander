import { type QueryClient, queryOptions } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { Project } from "../../../ipc/types/project";

export const keyOf = (workspaceId: string) => ["projects", workspaceId];

/** How the projects of a workspace are read. */
export const projectsOf = (workspaceId: string) =>
  queryOptions({
    queryKey: keyOf(workspaceId),
    queryFn: () => call("list_projects", { workspaceId }),
  });

/** Writes what a command answered into the list. A read under way can be older than it, so it is stopped first. */
export async function write(
  cache: QueryClient,
  workspaceId: string,
  change: (projects: Project[]) => Project[],
) {
  const queryKey = keyOf(workspaceId);
  await cache.cancelQueries({ queryKey });
  cache.setQueryData<Project[]>(
    queryKey,
    (projects) => projects && change(projects),
  );
}
