import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { PinChoice } from "../../ipc/types/PinChoice";
import type { PinsOfPlace } from "../../ipc/types/PinsOfPlace";
import { noteSaved, recentKey } from "../lastSaved";

/** What is pinned to the home page of a project, or to Home without one, in the order in which it was. */
export function usePins({ workspaceId, projectId }: PinsOfPlace) {
  return useQuery({
    // Read again whenever something is saved: what is pinned can have another name then, or be gone.
    queryKey: [...recentKey(workspaceId), "pins", projectId],
    queryFn: () => call("list_pins", { workspaceId, projectId }),
  });
}

/** Pins something to a home page, or takes it from there. */
export function useSetPin() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (choice: PinChoice) => call("set_pin", choice),
    onSettled: (_, __, { workspaceId }) => noteSaved(cache, workspaceId),
  });
}
