import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { NewWorkspace } from "../../ipc/types/NewWorkspace";
import type { Workspace } from "../../ipc/types/Workspace";
import type { WorkspaceChange } from "../../ipc/types/WorkspaceChange";

const queryKey = ["workspaces"];

/** Every workspace, the oldest first. */
export function useWorkspaces() {
  return useQuery({ queryKey, queryFn: () => call("list_workspaces", {}) });
}

/** Writes what a command answered into the list. A read under way can be older than it, so it is stopped first. */
async function write(
  cache: QueryClient,
  change: (workspaces: Workspace[]) => Workspace[],
) {
  await cache.cancelQueries({ queryKey });
  cache.setQueryData<Workspace[]>(
    queryKey,
    (workspaces) => workspaces && change(workspaces),
  );
}

/** Creates a workspace. The caller keeps the id for another try, so that one intent makes one workspace. */
export function useCreateWorkspace() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (workspace: NewWorkspace) =>
      call("create_workspace", workspace),
    onSuccess: (created) =>
      write(cache, (workspaces) => [
        ...workspaces.filter(({ id }) => id !== created.id),
        created,
      ]),
  });
}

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
