import { useRef } from "react";
import {
  DropIndicator,
  type DropTarget,
  type Key,
  useDragAndDrop,
} from "react-aria-components";
import {
  canMoveTo,
  canMoveToSpot,
  folderToMove,
  idsIn,
  itemToMove,
  type Movable,
  type Spot,
} from "../features/folders/tree";
import { itemDragType } from "../features/items/itemDragType";
import type { Folder } from "../ipc/types/Folder";
import type { ItemSummary } from "../ipc/types/ItemSummary";
import styles from "./Contents.module.css";
import { SCRATCHES } from "./openRows";
import { rowType } from "./useRefusedDrops";

export interface RowDrag {
  readonly folders: readonly Folder[];
  readonly items: readonly ItemSummary[];
  /** The rows of Strander's own that stand first. A drop on "Home", which is the first, goes to the top level. */
  readonly first: readonly string[];
  readonly onMove: (what: Movable, spot: Spot) => void;
}

/**
 * Drags a folder or an item with the pointer or the keys: into a folder, or between two rows, where a line shows the spot.
 * A row between others of a folder goes into that folder. A scratch only changes its place among the scratches.
 */
export function useRowDrag({ folders, items, first, onMove }: RowDrag) {
  const dragged = useRef<Movable>(undefined);

  function movable(key?: Key) {
    const folder = folders.find(({ id }) => id === key);
    if (folder) return folderToMove(folder);
    const item = items.find(({ id }) => id === key);
    return item && itemToMove(item);
  }

  /** Where the drop on a target leads to, or nothing when it cannot go there. */
  function spotAt(target: DropTarget): Spot | undefined {
    const what = dragged.current;
    if (!what || target.type === "root") return;
    const { key, dropPosition } = target;
    if (dropPosition === "on") {
      const isTop = key === first[0];
      if (!isTop && !folders.some(({ id }) => id === key)) return;
      const to = isTop ? null : String(key);
      return canMoveTo(folders, what, to) ? { to, beforeId: null } : undefined;
    }
    const spot = spotBeside(key, dropPosition === "before", !!what.isScratch);
    return spot && canMoveToSpot(folders, items, what, spot) ? spot : undefined;
  }

  function spotBeside(
    key: Key,
    isBefore: boolean,
    isScratch: boolean,
  ): Spot | undefined {
    if (key === SCRATCHES)
      return isBefore && !isScratch ? { to: null, beforeId: null } : undefined;
    if (first.includes(String(key)))
      return key === first.at(-1) && !isBefore && !isScratch
        ? { to: null, beforeId: idsIn(folders, items, null)[0] ?? null }
        : undefined;
    const beside = movable(key);
    if (!beside || !!beside.isScratch !== isScratch) return;
    const { id, from: to } = beside;
    if (isBefore) return { to, beforeId: id };
    const ids = idsIn(folders, items, to, isScratch);
    return { to, beforeId: ids[ids.indexOf(id) + 1] ?? null };
  }

  const { dragAndDropHooks } = useDragAndDrop({
    getItems: ([key]) => {
      dragged.current = movable(key);
      const what = dragged.current;
      if (!what) return [];
      const item = items.find(
        ({ id, kind }) => id === key && kind !== "scratch",
      );
      // A canvas takes an item too, which it shows on a card.
      return [
        { [rowType]: what.name, ...(item && { [itemDragType]: item.id }) },
      ];
    },
    renderDragPreview: ([{ [rowType]: name }]) => (
      <div className={styles.preview}>{name}</div>
    ),
    renderDropIndicator: (target) => (
      <DropIndicator target={target} className={styles.line} />
    ),
    acceptedDragTypes: [rowType],
    getDropOperation: (target) => (spotAt(target) ? "move" : "cancel"),
    onMove: ({ target }) => {
      const spot = spotAt(target);
      if (dragged.current && spot) onMove(dragged.current, spot);
    },
  });
  return dragAndDropHooks;
}
