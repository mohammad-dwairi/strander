import {
  type QueryClient,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { Folder } from "../../ipc/types/Folder";
import type { FolderChange } from "../../ipc/types/FolderChange";
import type { FolderDeletion } from "../../ipc/types/FolderDeletion";
import type { FolderSort } from "../../ipc/types/FolderSort";
import type { ItemsOfPlace } from "../../ipc/types/ItemsOfPlace";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import type { NewFolder } from "../../ipc/types/NewFolder";
import { itemsKey, readItemsAgain } from "../items/queries";
import { noteSaved } from "../lastSaved";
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
