import { queryOptions, useQueries } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CommandError } from "../../../ipc/types/command-error";
import type { ItemsOfPlace } from "../../../ipc/types/items-of-place";
import { projectsOf } from "../../project";
import { useWorkspaces } from "../../workspace";
import { listKey, type WorkspaceToMoveTo } from "./cache";

const foldersOf = (place: ItemsOfPlace) =>
  queryOptions({
    queryKey: listKey(place),
    queryFn: () => call("list_folders", { ...place }),
  });

/** Every place there is, in all workspaces, as far as each is read. */
export function useWorkspacesToMoveTo(): {
  readonly places: readonly WorkspaceToMoveTo[];
  readonly isReading: boolean;
  readonly error: CommandError | null;
} {
  const workspaces = useWorkspaces();
  const all = workspaces.data ?? [];
  const projects = useQueries({ queries: all.map(({ id }) => projectsOf(id)) });
  const places = all.flatMap(({ id: workspaceId }, at) => [
    { workspaceId, projectId: null },
    ...(projects[at].data ?? []).map(({ id }) => ({
      workspaceId,
      projectId: id,
    })),
  ]);
  const folders = useQueries({ queries: places.map(foldersOf) });
  const inPlace = (workspaceId: string, projectId: string | null) =>
    folders[
      places.findIndex(
        (place) =>
          place.workspaceId === workspaceId && place.projectId === projectId,
      )
    ].data ?? [];
  const reads = [workspaces, ...projects, ...folders];
  return {
    places: all.map((workspace, at) => ({
      workspace,
      folders: inPlace(workspace.id, null),
      projects: (projects[at].data ?? []).map((project) => ({
        project,
        folders: inPlace(workspace.id, project.id),
      })),
    })),
    isReading: reads.some(({ isPending }) => isPending),
    error: reads.find(({ error }) => error)?.error ?? null,
  };
}
