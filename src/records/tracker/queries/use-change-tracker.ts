import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { TrackerChange } from "../../../ipc/types/tracker-change";
import { readAll, writeTracker } from "./cache";

/** Gives a tracker another name, or turns its sprints on or off. */
export function useChangeTracker() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (change: TrackerChange) => call("change_tracker", change),
    onSuccess: (tracker, change) =>
      writeTracker(cache, change.tracker, tracker),
    onError: (_, { tracker }) => readAll(cache, tracker),
  });
}
