import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { Codebase } from "../../../ipc/types/codebase";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { codebasesKey } from "../../codebase";
import { noteSaved } from "../../saving";
import { worktreeKey } from "./cache";

/** Lets Strander read the worktrees of a codebase, or not any more. */
export function useAllowWorktrees(codebase: CodebaseOfProject) {
  const cache = useQueryClient();
  const { workspaceId, projectId, id } = codebase;
  return useMutation({
    mutationFn: (isAllowed: boolean) =>
      call("allow_worktrees", { codebase, isAllowed }),
    onSuccess: (changed) => {
      noteSaved(cache, workspaceId);
      cache.setQueryData<Codebase[]>(
        codebasesKey(workspaceId, projectId),
        (all) => all?.map((one) => (one.id === id ? changed : one)),
      );
      // What was read before is gone too, also from a tab.
      void cache.resetQueries({ queryKey: worktreeKey(id) });
    },
  });
}
