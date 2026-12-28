import {
  type DropTarget,
  type ItemDropTarget,
  ListLayout,
} from "react-aria-components";

export const ROW_HEIGHT = 24;

/** How much of a row, at its top and at its bottom, is between it and the next one. The rest is the row itself. */
const EDGE = 6;

/**
 * The rows of the contents, and where a drop on them goes. React Aria's own leaves 6 pixels of a row for a drop into a
 * folder. Under the last row is the end of the list here, and not the list as a whole.
 */
export class RowLayout extends ListLayout<unknown> {
  override getDropTargetFromPoint(
    x: number,
    y: number,
    isValid: (target: DropTarget) => boolean,
  ): DropTarget | null {
    const top = this.virtualizer!.visibleRect.y;
    const inRow = (y + top) % ROW_HEIGHT;
    const part =
      inRow < EDGE
        ? 0
        : inRow > ROW_HEIGHT - EDGE
          ? ROW_HEIGHT - 1
          : ROW_HEIGHT / 2;
    const target = super.getDropTargetFromPoint(x, y - inRow + part, isValid);
    if (target?.type !== "root") return target;
    return this.end(isValid);
  }

  /** The line of a drop stands over the rows beside it, whatever their colour. */
  override getDropTargetLayoutInfo(target: ItemDropTarget) {
    const line = super.getDropTargetLayoutInfo(target);
    line.zIndex = 1;
    line.allowOverflow = true;
    return line;
  }

  /** After the last row, or before the group it is in when nothing can be dropped there. */
  private end(isValid: (target: DropTarget) => boolean) {
    const { collection } = this.virtualizer!;
    let last = collection.getItem(collection.getLastKey()!);
    // The last key can be that of what is drawn in a row.
    while (last && last.type !== "item")
      last = collection.getItem(last.parentKey!);
    if (!last) return null;
    const after: ItemDropTarget = {
      type: "item",
      key: last.key,
      dropPosition: "after",
    };
    if (isValid(after)) return after;
    let row: typeof last | null = last;
    while (row && row.parentKey != null)
      row = collection.getItem(row.parentKey);
    if (!row) return null;
    const before: ItemDropTarget = {
      ...after,
      key: row.key,
      dropPosition: "before",
    };
    return isValid(before) ? before : null;
  }
}
