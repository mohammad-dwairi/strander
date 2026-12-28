import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import type { NewPullRequest } from "../../../ipc/types/new-pull-request";
import { ofCodebase, startKey } from "./cache";

/** Creates a pull request on GitHub, and gives its number. */
export function useCreatePullRequest(codebase: CodebaseOfProject) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async (pull: NewPullRequest) => ({
      number: await call("create_pull_request", { codebase, new: pull }),
    }),
    // It can be there also when the answer was lost.
    onSettled() {
      void cache.invalidateQueries({ queryKey: startKey(codebase.id) });
      void cache.invalidateQueries({
        queryKey: [...ofCodebase(codebase.id), "list"],
      });
    },
  });
}
