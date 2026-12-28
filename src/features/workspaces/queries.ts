import {
  type QueryClient,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { NewWorkspace } from "../../ipc/types/NewWorkspace";
import type { Workspace } from "../../ipc/types/Workspace";
import type { WorkspaceChange } from "../../ipc/types/WorkspaceChange";

const queryKey = ["workspaces"];

/** Every workspace: Personal first, and then the oldest first. */
export function useWorkspaces() {
  return useQuery({ queryKey, queryFn: () => call("list_workspaces", {}) });
}

/** The name of a workspace, for what is in none of its projects, or nothing until it is read. */
export const useWorkspaceName = (workspaceId: string) =>
  useWorkspaces().data?.find(({ id }) => id === workspaceId)?.name;

/**
 * When an item was last saved in any project of the workspace, as it was when this was read. What the window saves
 * after that is in `useLastSaved`.
 */
export function useSavedBefore(workspaceId?: string) {
  return useQuery({
    queryKey: ["saved-before", workspaceId],
    queryFn: workspaceId
      ? () => call("read_last_saved", { workspaceId })
      : skipToken,
  }).data?.at;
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
