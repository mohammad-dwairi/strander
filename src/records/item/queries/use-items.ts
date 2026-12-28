import { skipToken, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import { itemsKey } from "./cache";

/**
 * Every item of a project, or of the workspace itself when the project is null, the oldest first and without what is
 * written in it. Nothing is read while there is no place.
 */
export function useItems(workspaceId: string, projectId?: string | null) {
  return useQuery({
    queryKey: itemsKey({ workspaceId, projectId: projectId ?? null }),
    queryFn:
      projectId === undefined
        ? skipToken
        : () => call("list_items", { workspaceId, projectId }),
  });
}
