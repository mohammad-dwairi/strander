import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { TrackerDeletion } from "../../../ipc/types/tracker-deletion";
import { readAll, readAround } from "./cache";

/** Deletes a tracker for good, with everything in it. */
export function useDeleteTracker() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (deletion: TrackerDeletion) => call("delete_tracker", deletion),
    onSuccess: (_, { tracker }) => readAround(cache, tracker),
    onError: (_, { tracker }) => readAll(cache, tracker),
  });
}
