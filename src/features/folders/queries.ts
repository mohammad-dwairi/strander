import {
  type QueryClient,
  queryOptions,
  skipToken,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { CommandError } from "../../ipc/types/CommandError";
import type { Folder } from "../../ipc/types/Folder";
import type { FolderChange } from "../../ipc/types/FolderChange";
import type { FolderDeletion } from "../../ipc/types/FolderDeletion";
import type { FolderSort } from "../../ipc/types/FolderSort";
import type { ItemsOfPlace } from "../../ipc/types/ItemsOfPlace";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import type { MoveElsewhere } from "../../ipc/types/MoveElsewhere";
import type { NewFolder } from "../../ipc/types/NewFolder";
import type { Project } from "../../ipc/types/Project";
import type { Workspace } from "../../ipc/types/Workspace";
import { readRecordsAgain } from "../activity/queries";
import { itemsKey, readItemsAgain } from "../items/queries";
import { noteSaved } from "../lastSaved";
import { projectsOf } from "../projects/queries";
import { useWorkspaces } from "../workspaces/queries";
import { type Movable, type Spot, withMove } from "./tree";

const listKey = ({ workspaceId, projectId }: ItemsOfPlace) => [
  "folders",
  workspaceId,
  projectId,
];

/** Every folder of a project, or of the workspace itself when the project is null. Nothing is read without a place. */
export function useFolders(workspaceId: string, projectId?: string | null) {
  return useQuery({
    queryKey: listKey({ workspaceId, projectId: projectId ?? null }),
    queryFn:
      projectId === undefined
        ? skipToken
        : () => call("list_folders", { workspaceId, projectId }),
  });
}

const foldersOf = (place: ItemsOfPlace) =>
  queryOptions({
    queryKey: listKey(place),
    queryFn: () => call("list_folders", { ...place }),
  });

/** A workspace with everything in it that something can be moved to. */
export interface WorkspaceToMoveTo {
  readonly workspace: Workspace;
  /** The folders of the workspace itself. */
  readonly folders: readonly Folder[];
  readonly projects: readonly {
    readonly project: Project;
    readonly folders: readonly Folder[];
  }[];
}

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

/** Moves an item, or a folder with all in it, to another project or workspace. Much is read of both, so all is read again. */
export function useMoveElsewhere() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (move: MoveElsewhere) => call("move_elsewhere", move),
    onSuccess: (_, { workspaceId, to }) => {
      noteSaved(cache, workspaceId);
      noteSaved(cache, to.workspaceId);
    },
    // Nobody waits for the reads: the question closes once it is moved.
    onSettled: () => void readRecordsAgain(cache),
  });
}

/** Writes a folder that the core answered with into what is read already. */
async function write(cache: QueryClient, place: ItemsOfPlace, folder: Folder) {
  const queryKey = listKey(place);
  await cache.cancelQueries({ queryKey });
  cache.setQueryData<Folder[]>(queryKey, (folders) =>
    folders?.some(({ id }) => id === folder.id)
      ? folders.map((other) => (other.id === folder.id ? folder : other))
      : folders && [...folders, folder],
  );
  noteSaved(cache, place.workspaceId);
}

/** Creates a folder. The caller keeps the id for another try, so that one intent makes one folder. */
export function useCreateFolder() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (folder: NewFolder) => call("create_folder", folder),
    onSuccess: (created, folder) => write(cache, folder, created),
  });
}

/** Renames a folder. After a refusal the folders are read again, so that another try is made on what is there now. */
export function useChangeFolder() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (change: FolderChange) => call("change_folder", change),
    onSuccess: (changed, change) => write(cache, change, changed),
    onError: (_, change) =>
      cache.invalidateQueries({ queryKey: listKey(change) }),
  });
}

/** Something of a place that is moved, and where it goes. */
export interface Move extends Spot {
  readonly place: ItemsOfPlace;
  readonly what: Movable;
}

/** Reads again where everything of a place is. */
const readPlaces = (cache: QueryClient, place: ItemsOfPlace) =>
  Promise.all([
    cache.invalidateQueries({ queryKey: listKey(place) }),
    readItemsAgain(cache, place),
  ]);

/** Moves an item or a folder. It is there at once, and goes back when the core refuses. */
export function useMoveRow() {
  const cache = useQueryClient();
  return useMutation({
    mutationKey: ["move"],
    // One after another, so that the last one wins.
    scope: { id: "move" },
    mutationFn: ({ place, what: { type, id }, to, beforeId }: Move) =>
      type === "item"
        ? call("move_item", { ...place, id, folderId: to, beforeId })
        : call("move_folder", { ...place, id, parentId: to, beforeId }),
    onMutate: async ({ place, what, ...spot }) => {
      const folderKey = listKey(place);
      const itemKey = itemsKey(place);
      await cache.cancelQueries({ queryKey: folderKey });
      await cache.cancelQueries({ queryKey: itemKey });
      const folders = cache.getQueryData<Folder[]>(folderKey);
      const items = cache.getQueryData<ItemSummary[]>(itemKey);
      if (!folders || !items) return;
      const moved = withMove(folders, items, what, spot);
      cache.setQueryData(folderKey, moved.folders);
      cache.setQueryData(itemKey, moved.items);
    },
    onSuccess: (_, { place }) => noteSaved(cache, place.workspaceId),
    onSettled: (_, __, { place }) =>
      // Until the last of them is made, a read would show the one before.
      cache.isMutating({ mutationKey: ["move"] }) === 1
        ? readPlaces(cache, place)
        : undefined,
  });
}

/** Puts what is in a folder, or at the top level, into the order of its names. */
export function useSortFolder() {
  const cache = useQueryClient();
  return useMutation({
    scope: { id: "move" },
    mutationFn: (sort: FolderSort) => call("sort_folder", sort),
    onSuccess: (_, { workspaceId }) => noteSaved(cache, workspaceId),
    onSettled: (_, __, sort) => readPlaces(cache, sort),
  });
}

/** Deletes a folder. What was in it is somewhere else then, so the items are read again too. */
export function useDeleteFolder() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (deletion: FolderDeletion) => call("delete_folder", deletion),
    onSuccess: (_, { workspaceId }) => noteSaved(cache, workspaceId),
    // Nobody waits for the reads: the question closes once the folder is deleted.
    onSettled: (_, __, deletion) => {
      void readPlaces(cache, deletion);
    },
  });
}
