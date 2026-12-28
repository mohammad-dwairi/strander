import { keepPreviousData, skipToken, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { LINKS_AGAIN } from "./cache";

/** The text of a file as the disk has it, to look at alone, and once more every few seconds where it stays in sight. */
export function useCodeText(
  codebase: CodebaseOfProject,
  path?: string,
  { isWatched = false }: { readonly isWatched?: boolean } = {},
) {
  return useQuery({
    queryKey: ["code-text", codebase.id, path],
    queryFn:
      path === undefined
        ? skipToken
        : async () => {
            const file = await call("read_code_file", {
              codebase,
              path,
              known: null,
            });
            return { path, text: file!.text };
          },
    refetchInterval: isWatched && LINKS_AGAIN,
    // The text of the file before stays until that of this one is there.
    placeholderData: keepPreviousData,
    gcTime: 0,
  });
}
