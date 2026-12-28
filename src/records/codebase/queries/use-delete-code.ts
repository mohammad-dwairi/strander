import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import type { CommandError } from "../../../ipc/types/command-error";
import type { CodeFiles } from "../code-files";
import { settled } from "./cache";

/** What went to the Trash, and why the next one did not. */
interface Deleted {
  readonly gone: readonly string[];
  readonly error?: CommandError;
}

/** Moves files and folders to the Trash, one after another, until one of them does not go. */
export function useDeleteCode(files: CodeFiles) {
  const cache = useQueryClient();
  return useMutation<
    Deleted,
    CommandError,
    { readonly codebase: CodebaseOfProject; readonly paths: readonly string[] }
  >({
    mutationFn: async ({ codebase, paths }) => {
      await settled(files, codebase, paths);
      const gone: string[] = [];
      for (const path of paths) {
        try {
          await call("delete_code_entry", { codebase, path });
        } catch (error) {
          // What another program deleted meanwhile is as gone as the person wants it.
          if ((error as CommandError).code !== "code.not-found")
            return { gone, error: error as CommandError };
        }
        gone.push(path);
      }
      return { gone };
    },
    onSuccess: (_, { codebase }) =>
      void cache.invalidateQueries({ queryKey: ["code-folders", codebase.id] }),
  });
}
