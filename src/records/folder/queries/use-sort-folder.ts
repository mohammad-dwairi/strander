import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { FolderSort } from "../../../ipc/types/folder-sort";
import { noteSaved } from "../../saving";
import { readPlaces } from "./cache";

/** Puts what is in a folder, or at the top level, into the order of its names. */
export function useSortFolder() {
  const cache = useQueryClient();
  return useMutation({
    scope: { id: "move" },
    mutationFn: (sort: FolderSort) => call("sort_folder", sort),
    onSuccess: (_, { workspaceId }) => noteSaved(cache, workspaceId),
    onSettled: (_, __, sort) => readPlaces(cache, sort),
  });
}
