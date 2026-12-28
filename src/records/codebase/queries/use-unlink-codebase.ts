import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { Codebase } from "../../../ipc/types/codebase";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { noteSaved } from "../../saving";
import { codebasesKey } from "./cache";

/** Takes a codebase out of its project. Its folder stays as it is. */
export function useUnlinkCodebase() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (codebase: CodebaseOfProject) =>
      call("unlink_codebase", codebase),
    onSuccess: (_, { workspaceId, projectId, id }) => {
      noteSaved(cache, workspaceId);
      cache.setQueryData<Codebase[]>(
        codebasesKey(workspaceId, projectId),
        (all) => all?.filter((one) => one.id !== id),
      );
      // The links of tickets to its pull requests went with it.
      void cache.invalidateQueries({ queryKey: ["board"] });
      void cache.invalidateQueries({ queryKey: ["ticket"] });
    },
  });
}
