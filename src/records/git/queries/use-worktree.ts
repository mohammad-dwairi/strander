import { skipToken, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { AGAIN } from "../../codebase";
import { REST, worktreeKey } from "./cache";
import { took } from "./took";

/** How often a worktree is read that is in the list alone, in milliseconds. */
const SELDOM = 10_000;

/** What was changed in a worktree since its last commit. Nothing is read without an id. */
export function useWorktree(
  codebase: CodebaseOfProject,
  worktree?: string,
  isChosen = false,
) {
  const timed = `${codebase.id} ${worktree}`;
  return useQuery({
    queryKey: [...worktreeKey(codebase.id), "state", worktree],
    queryFn: worktree
      ? async () => {
          const start = performance.now();
          try {
            return await call("read_worktree", { codebase, worktree });
          } finally {
            took.set(timed, performance.now() - start);
          }
        }
      : skipToken,
    refetchInterval: () =>
      Math.max(isChosen ? AGAIN : SELDOM, REST * (took.get(timed) ?? 0)),
  });
}
