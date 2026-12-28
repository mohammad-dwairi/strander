import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { FolderDeletion } from "../../../ipc/types/folder-deletion";
import { noteSaved } from "../../saving";
import { readPlaces } from "./cache";

/** Deletes a folder. What was in it is somewhere else then, so the items are read again too. */
export function useDeleteFolder() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (deletion: FolderDeletion) => call("delete_folder", deletion),
    onSuccess: (_, { workspaceId }) => noteSaved(cache, workspaceId),
    // Nobody waits for the reads: the question closes once the folder is deleted.
    onSettled: (_, __, deletion) => {
      void readPlaces(cache, deletion);
    },
  });
}
