import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodeEntryName } from "../../../ipc/types/code-entry-name";
import type { CommandError } from "../../../ipc/types/command-error";
import type { CodeFiles } from "../code-files";
import { settled } from "./cache";

/** Renames a file or a folder where it is. */
export function useRenameCode(files: CodeFiles) {
  const cache = useQueryClient();
  return useMutation<null, CommandError, CodeEntryName>({
    mutationFn: async (entry) => {
      await settled(files, entry.codebase, [entry.path]);
      return call("rename_code_entry", entry);
    },
    onSuccess: (_, { codebase }) =>
      void cache.invalidateQueries({ queryKey: ["code-folders", codebase.id] }),
  });
}
