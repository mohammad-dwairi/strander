import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { FolderChange } from "../../../ipc/types/folder-change";
import { listKey, write } from "./cache";

/** Renames a folder. After a refusal the folders are read again, so that another try is made on what is there now. */
export function useChangeFolder() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (change: FolderChange) => call("change_folder", change),
    onSuccess: (changed, change) => write(cache, change, changed),
    onError: (_, change) =>
      cache.invalidateQueries({ queryKey: listKey(change) }),
  });
}
