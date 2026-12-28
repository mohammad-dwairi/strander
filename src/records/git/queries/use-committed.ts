import { skipToken, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";

/** The text of a file in the last commit, or null when it has no such file. Nothing is read without a commit. */
export function useCommitted(
  codebase: CodebaseOfProject,
  path: string,
  head?: string | null,
) {
  return useQuery({
    queryKey: ["git-committed", codebase.id, head, path],
    queryFn: head
      ? () => call("read_committed_file", { codebase, path })
      : skipToken,
    // A commit never changes.
    staleTime: Infinity,
    gcTime: 0,
  });
}
