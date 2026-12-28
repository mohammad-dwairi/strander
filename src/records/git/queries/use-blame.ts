import { skipToken, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";

/** Which commit wrote each line of a file, as one commit has the file. Nothing is asked without a commit. */
export function useBlame(
  codebase: CodebaseOfProject,
  path: string,
  commit?: string | null,
) {
  return useQuery({
    queryKey: ["git-blame", codebase.id, commit, path],
    queryFn: commit
      ? () => call("read_blame", { codebase, commit, path })
      : skipToken,
    // A commit never changes.
    staleTime: Infinity,
  });
}
