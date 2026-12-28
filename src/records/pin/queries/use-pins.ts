import { useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { PinsOfPlace } from "../../../ipc/types/pins-of-place";
import { recentKey } from "../../saving";

/** What is pinned to the home page of a project, or to Home without one, in the order in which it was. */
export function usePins({ workspaceId, projectId }: PinsOfPlace) {
  return useQuery({
    // Read again whenever something is saved: what is pinned can have another name then, or be gone.
    queryKey: [...recentKey(workspaceId), "pins", projectId],
    queryFn: () => call("list_pins", { workspaceId, projectId }),
  });
}
