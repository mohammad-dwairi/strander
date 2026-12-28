import type { Canvas } from "../../../ipc/types/canvas";
import type { CanvasNode } from "../../../ipc/types/canvas-node";
import type { ItemSummary } from "../../../ipc/types/item-summary";
import type { Shape } from "../../../ipc/types/shape";
import type { Ids } from "../../../records/canvas";
import type { Spot } from "../board";

/** What can be done on a board, wherever it is asked for. */
export interface BoardActions {
  readonly canvas: Canvas;
  readonly selected: Ids;
  readonly canEdit: (id: string) => boolean;
  readonly itemOf: (node?: CanvasNode) => ItemSummary | undefined;
  readonly onChange: (canvas: Canvas) => void;
  /** Writes what a node says, or the label of a line in its middle or at an end. */
  readonly onEdit: (id: string, end?: "from" | "to") => void;
  readonly onOpen: (itemId: string) => void;
  readonly onWrite: (spot: Spot) => void;
  readonly onNewPage: (spot: Spot) => void;
  /** Shows a page over the whole screen. */
  readonly onPresent: (pageId: string) => void;
  readonly onDots: () => void;
  /** Asks which item a new card shows. */
  readonly onPick: (spot: Spot) => void;
  /** Puts a group around what is selected. */
  readonly onGroup: () => void;
  readonly onNewGroup: (spot: Spot) => void;
  readonly onShape: (shape: Shape, spot: Spot) => void;
  /** Asks for a text that says what is in a diagram. */
  readonly onDescribe: () => void;
  /** Arranges what is selected anew, or everything when nothing is. */
  readonly onTidy?: () => void;
  /** Joins the two nodes that are selected. */
  readonly onConnect: () => void;
  readonly onDuplicate: () => void;
  readonly onRemove: () => void;
  readonly onShowSelected: () => void;
  readonly onShowAll: () => void;
  readonly onUndo?: () => void;
  readonly onRedo?: () => void;
}
