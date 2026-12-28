import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { Codebase } from "../../../ipc/types/codebase";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { noteSaved } from "../../saving";
import { codebasesKey } from "./cache";

/** Lets the person choose a folder and links it. It gives nothing when they choose none. */
export function useLinkCodebase() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (codebase: CodebaseOfProject) =>
      call("link_codebase", codebase),
    onSuccess: (linked, { workspaceId, projectId }) => {
      if (!linked) return;
      noteSaved(cache, workspaceId);
      cache.setQueryData<Codebase[]>(
        codebasesKey(workspaceId, projectId),
        (all = []) => [...all.filter(({ id }) => id !== linked.id), linked],
      );
    },
  });
}
