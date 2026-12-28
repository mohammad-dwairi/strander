import { skipToken, useQuery } from "@tanstack/react-query";
import { keyOf } from "./last-saved";

/** When something in the workspace was last saved since the window opened, or nothing when nothing was. */
export function useLastSaved(workspaceId?: string) {
  return useQuery<string>({
    queryKey: keyOf(workspaceId ?? ""),
    queryFn: skipToken,
    gcTime: Infinity,
  }).data;
}
