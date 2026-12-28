import { skipToken, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import { listKey } from "./cache";

/** Every folder of a project, or of the workspace itself when the project is null. Nothing is read without a place. */
export function useFolders(workspaceId: string, projectId?: string | null) {
  return useQuery({
    queryKey: listKey({ workspaceId, projectId: projectId ?? null }),
    queryFn:
      projectId === undefined
        ? skipToken
        : () => call("list_folders", { workspaceId, projectId }),
  });
}
