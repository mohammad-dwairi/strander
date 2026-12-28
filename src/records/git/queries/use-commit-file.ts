import { skipToken, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";

/** The text of a file before a commit and after it. */
export function useCommitFile(
  codebase: CodebaseOfProject,
  commit: string | undefined,
  path: string,
) {
  return useQuery({
    queryKey: ["git-commit-file", codebase.id, commit, path],
    queryFn: commit
      ? () => call("read_commit_file", { codebase, commit, path })
      : skipToken,
    staleTime: Infinity,
    gcTime: 0,
  });
}
