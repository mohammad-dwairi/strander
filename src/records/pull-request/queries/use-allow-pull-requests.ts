import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { Codebase } from "../../../ipc/types/codebase";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { codebasesKey } from "../../codebase";
import { noteSaved } from "../../saving";
import { ofCodebase } from "./cache";

/** Lets Strander read the pull requests of a repository for a codebase, or of none any more. */
export function useAllowPullRequests(codebase: CodebaseOfProject) {
  const cache = useQueryClient();
  const { workspaceId, projectId, id } = codebase;
  return useMutation({
    mutationFn: (repository: string | null) =>
      call("allow_pull_requests", { codebase, repository }),
    onSuccess: (changed) => {
      noteSaved(cache, workspaceId);
      cache.setQueryData<Codebase[]>(
        codebasesKey(workspaceId, projectId),
        (all) => all?.map((one) => (one.id === id ? changed : one)),
      );
      // What was read before is gone too.
      cache.removeQueries({ queryKey: ofCodebase(id) });
    },
  });
}
