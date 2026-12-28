import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { WorkspaceChange } from "../../../ipc/types/workspace-change";
import { queryKey, write } from "./cache";

/** Renames a workspace. After a refusal the list is read again, so another try is on what is there now. */
export function useChangeWorkspace() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (change: WorkspaceChange) => call("change_workspace", change),
    onSuccess: (changed) =>
      write(cache, (workspaces) =>
        workspaces.map((workspace) =>
          workspace.id === changed.id ? changed : workspace,
        ),
      ),
    onError: () => cache.invalidateQueries({ queryKey }),
  });
}
