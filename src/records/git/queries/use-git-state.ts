import { skipToken, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { AGAIN } from "../../codebase";
import { REST } from "./cache";
import { took } from "./took";
import { stateKey } from "./use-git-tasks";

/**
 * What was changed in a codebase since its last commit, or null when it has no Git. While it is watched it is read again and
 * again, because other programs change it too.
 */
export function useGitState(codebase?: CodebaseOfProject, isWatched = true) {
  return useQuery({
    queryKey: stateKey(codebase?.id),
    queryFn: codebase
      ? async () => {
          const start = performance.now();
          try {
            return await call("read_git_state", codebase);
          } finally {
            took.set(codebase.id, performance.now() - start);
          }
        }
      : skipToken,
    refetchInterval:
      isWatched &&
      (() => Math.max(AGAIN, REST * (took.get(codebase?.id ?? "") ?? 0))),
  });
}
