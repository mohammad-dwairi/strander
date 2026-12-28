import { skipToken, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";

/** What a commit says, and which files it changed. */
export function useCommit(codebase: CodebaseOfProject, commit?: string) {
  return useQuery({
    queryKey: ["git-commit", codebase.id, commit],
    queryFn: commit
      ? () => call("read_commit", { codebase, commit })
      : skipToken,
    // A commit never changes.
    staleTime: Infinity,
  });
}
