import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { MoveElsewhere } from "../../../ipc/types/move-elsewhere";
import { readRecordsAgain } from "../../activity";
import { noteSaved } from "../../saving";

/** Moves an item, or a folder with all in it, to another project or workspace. Much is read of both, so all is read again. */
export function useMoveElsewhere() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (move: MoveElsewhere) => call("move_elsewhere", move),
    onSuccess: (_, { workspaceId, to }) => {
      noteSaved(cache, workspaceId);
      noteSaved(cache, to.workspaceId);
    },
    // Nobody waits for the reads: the question closes once it is moved.
    onSettled: () => void readRecordsAgain(cache),
  });
}
