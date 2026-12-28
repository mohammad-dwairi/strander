import type { QueryClient } from "@tanstack/react-query";
import type { Folder } from "../../../ipc/types/folder";
import type { ItemsOfPlace } from "../../../ipc/types/items-of-place";
import type { Project } from "../../../ipc/types/project";
import type { Workspace } from "../../../ipc/types/workspace";
import { readItemsAgain } from "../../item";
import { noteSaved } from "../../saving";
import type { Movable, Spot } from "../tree";

export const listKey = ({ workspaceId, projectId }: ItemsOfPlace) => [
  "folders",
  workspaceId,
  projectId,
];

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

/** Writes a folder that the core answered with into what is read already. */
export async function write(
  cache: QueryClient,
  place: ItemsOfPlace,
  folder: Folder,
) {
  const queryKey = listKey(place);
  await cache.cancelQueries({ queryKey });
  cache.setQueryData<Folder[]>(queryKey, (folders) =>
    folders?.some(({ id }) => id === folder.id)
      ? folders.map((other) => (other.id === folder.id ? folder : other))
      : folders && [...folders, folder],
  );
  noteSaved(cache, place.workspaceId);
}

/** Something of a place that is moved, and where it goes. */
export interface Move extends Spot {
  readonly place: ItemsOfPlace;
  readonly what: Movable;
}

/** Reads again where everything of a place is. */
export const readPlaces = (cache: QueryClient, place: ItemsOfPlace) =>
  Promise.all([
    cache.invalidateQueries({ queryKey: listKey(place) }),
    readItemsAgain(cache, place),
  ]);
