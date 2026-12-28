import { skipToken, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { AGAIN } from "../../codebase";

const worktreesKey = (codebaseId: string) => ["git-worktrees", codebaseId];

/** The worktrees of the repository, the main one first. An agent makes one at any time. */
export function useWorktrees(codebase: CodebaseOfProject, isShown = true) {
  return useQuery({
    queryKey: worktreesKey(codebase.id),
    queryFn: isShown ? () => call("list_worktrees", codebase) : skipToken,
    refetchInterval: AGAIN,
  });
}
