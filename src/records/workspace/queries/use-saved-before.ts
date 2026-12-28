import { skipToken, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";

/**
 * When an item was last saved in any project of the workspace, as it was when this was read. What the window saves
 * after that is in `useLastSaved`.
 */
export function useSavedBefore(workspaceId?: string) {
  return useQuery({
    queryKey: ["saved-before", workspaceId],
    queryFn: workspaceId
      ? () => call("read_last_saved", { workspaceId })
      : skipToken,
  }).data?.at;
}
