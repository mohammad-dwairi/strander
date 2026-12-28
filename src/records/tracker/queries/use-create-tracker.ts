import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { NewTracker } from "../../../ipc/types/new-tracker";
import { noteSaved } from "../../saving";
import { listKey } from "./cache";

/** Creates a tracker. The caller keeps the id for another try, so that one intent makes one tracker. */
export function useCreateTracker() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (tracker: NewTracker) => call("create_tracker", tracker),
    onSuccess: async (_, { tracker: { workspaceId, projectId } }) => {
      noteSaved(cache, workspaceId);
      // It is gone to at once, so the list has to know it by then.
      await cache.invalidateQueries({
        queryKey: listKey(workspaceId, projectId),
      });
    },
  });
}
