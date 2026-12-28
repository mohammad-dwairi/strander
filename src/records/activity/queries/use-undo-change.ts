import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { ChangeRef } from "../../../ipc/types/change-ref";
import { noteSaved } from "../../saving";
import { readRecordsAgain } from "./cache";

/** Takes a change back. The change that did that can be taken back in turn. */
export function useUndoChange() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (change: ChangeRef) => call("undo_change", change),
    onSuccess: (_, { workspaceId }) => noteSaved(cache, workspaceId),
    onSettled: () => readRecordsAgain(cache),
  });
}
