import { skipToken, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import { listKey } from "./cache";

/** The trackers of a project. Nothing is read without one. */
export function useTrackers(workspaceId: string, projectId?: string) {
  return useQuery({
    queryKey: listKey(workspaceId, projectId ?? ""),
    queryFn: projectId
      ? () => call("list_trackers", { workspaceId, projectId })
      : skipToken,
  });
}
