import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { NewFolder } from "../../../ipc/types/new-folder";
import { write } from "./cache";

/** Creates a folder. The caller keeps the id for another try, so that one intent makes one folder. */
export function useCreateFolder() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (folder: NewFolder) => call("create_folder", folder),
    onSuccess: (created, folder) => write(cache, folder, created),
  });
}
