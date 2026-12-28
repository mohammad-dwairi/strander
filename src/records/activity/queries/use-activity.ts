import { useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import { recentKey } from "../../saving";

/** What was done in a workspace, or in one project of it, the last first. */
export function useActivity(workspaceId: string, projectId: string | null) {
  return useQuery({
    // Read again with what was changed last, whenever something is saved.
    queryKey: [...recentKey(workspaceId), "activity", projectId],
    queryFn: () => call("list_activity", { workspaceId, projectId }),
  });
}
