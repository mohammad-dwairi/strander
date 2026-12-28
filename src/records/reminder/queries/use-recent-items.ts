import { useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import { recentKey } from "../../saving";

/** The most items that Activity shows. */
const MOST = 100;

/** The items of the workspace that were changed last, wherever they are in it, the last one first. */
export function useRecentItems(workspaceId: string) {
  return useQuery({
    queryKey: recentKey(workspaceId),
    queryFn: () => call("list_recent_items", { workspaceId, most: MOST }),
  });
}
