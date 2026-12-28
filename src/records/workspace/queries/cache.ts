import type { QueryClient } from "@tanstack/react-query";
import type { Workspace } from "../../../ipc/types/workspace";

export const queryKey = ["workspaces"];

/** Writes what a command answered into the list. A read under way can be older than it, so it is stopped first. */
export async function write(
  cache: QueryClient,
  change: (workspaces: Workspace[]) => Workspace[],
) {
  await cache.cancelQueries({ queryKey });
  cache.setQueryData<Workspace[]>(
    queryKey,
    (workspaces) => workspaces && change(workspaces),
  );
}
