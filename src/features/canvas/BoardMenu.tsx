import { Icon } from "../../components/Icon";
import {
  ContextMenu,
  MenuItem,
  MenuLine,
  Submenu,
} from "../../components/Menu";
import type { Canvas } from "../../ipc/types/Canvas";
import type { CanvasNode } from "../../ipc/types/CanvasNode";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import type { LineEnd } from "../../ipc/types/LineEnd";
import type { Spot } from "./Board";
import {
  align,
  type Alignment,
  colour,
  colourOf,
  type Ids,
} from "./boardState";
import { colours } from "./colours";
import styles from "./Controls.module.css";
import type { Point } from "./geometry";

/** What can be done on a board, wherever it is asked for. */
export interface BoardActions {
  readonly canvas: Canvas;
  readonly selected: Ids;
  readonly canEdit: (id: string) => boolean;
  readonly itemOf: (node?: CanvasNode) => ItemSummary | undefined;
  readonly onChange: (canvas: Canvas) => void;
  readonly onEdit: (id: string) => void;
  readonly onOpen: (itemId: string) => void;
  readonly onWrite: (spot: Spot) => void;
  /** Asks which item a new card shows. */
  readonly onPick: (spot: Spot) => void;
  /** Puts a group around what is selected. */
  readonly onGroup: () => void;
  readonly onNewGroup: (spot: Spot) => void;
  /** Joins the two nodes that are selected. */
  readonly onConnect: () => void;
  readonly onDuplicate: () => void;
  readonly onRemove: () => void;
  readonly onShowSelected: () => void;
  readonly onShowAll: () => void;
  readonly onUndo?: () => void;
  readonly onRedo?: () => void;
}

export const alignments: readonly {
  readonly id: Alignment;
  readonly name: string;
}[] = [
  { id: "left", name: "Left" },
  { id: "centre", name: "Centre" },
  { id: "right", name: "Right" },
  { id: "top", name: "Top" },
  { id: "middle", name: "Middle" },
  { id: "bottom", name: "Bottom" },
  { id: "row", name: "In a row" },
  { id: "column", name: "In a column" },
];

/** The colours, as items of a menu, for all that is selected. */
export function colourItems({ canvas, selected, onChange }: BoardActions) {
  const now = colourOf(canvas, selected);
  return [{ id: null, name: "None" }, ...colours].map(({ id, name }) => (
    <MenuItem
      key={name}
      icon={<span data-colour={id ?? undefined} className={styles.swatch} />}
      name={name}
      isCurrent={now === id}
      onAction={() => onChange(colour(canvas, selected, id))}
    />
  ));
}

const ways: readonly {
  readonly name: string;
  readonly fromEnd: LineEnd;
  readonly toEnd: LineEnd;
}[] = [
  { name: "No arrow", fromEnd: "none", toEnd: "none" },
  { name: "One way", fromEnd: "none", toEnd: "arrow" },
  { name: "Both ways", fromEnd: "arrow", toEnd: "arrow" },
];

/** Which ends of the selected lines have an arrow, as items of a menu. */
export function directions({ canvas, selected, onChange }: BoardActions) {
  const lines = canvas.edges.filter(({ id }) => selected.has(id));
  return ways.map(({ name, ...ends }) => (
    <MenuItem
      key={name}
      name={name}
      isCurrent={lines.every(
        ({ fromEnd, toEnd }) =>
          fromEnd === ends.fromEnd && toEnd === ends.toEnd,
      )}
      onAction={() =>
        onChange({
          ...canvas,
          edges: canvas.edges.map((edge) =>
            selected.has(edge.id) ? { ...edge, ...ends } : edge,
          ),
        })
      }
    />
  ));
}

export interface BoardMenuProps {
  readonly at: Point;
  readonly spot: Spot;
  readonly on: BoardActions;
  readonly onClose: () => void;
}

/** The menu of what is selected, or of the board itself, or what a line leads to that was let go over nothing. */
export function BoardMenu({ at, spot, on, onClose }: BoardMenuProps) {
  const { canvas, selected } = on;
  const adding = (
    <>
      <MenuItem
        icon={<Icon name="card" />}
        name="Add a card"
        onAction={() => on.onWrite(spot)}
      />
      <MenuItem
        icon={<Icon name="document" />}
        name="Add an item…"
        onAction={() => on.onPick(spot)}
      />
    </>
  );
  if (spot.line)
    return (
      <ContextMenu label="Connect to" at={at} onClose={onClose}>
        {adding}
      </ContextMenu>
    );
  if (selected.size === 0)
    return (
      <ContextMenu label="Board" at={at} onClose={onClose}>
        {adding}
        <MenuItem
          icon={<Icon name="group" />}
          name="Add a group"
          onAction={() => on.onNewGroup(spot)}
        />
        <MenuLine />
        <MenuItem
          icon={<Icon name="undo" />}
          name="Undo"
          shortcut="⌘Z"
          isDisabled={!on.onUndo}
          onAction={() => on.onUndo?.()}
        />
        <MenuItem
          icon={<Icon name="redo" />}
          name="Redo"
          shortcut="⇧⌘Z"
          isDisabled={!on.onRedo}
          onAction={() => on.onRedo?.()}
        />
        <MenuLine />
        <MenuItem
          icon={<Icon name="fit" />}
          name="Zoom to fit"
          shortcut="⇧1"
          onAction={on.onShowAll}
        />
      </ContextMenu>
    );

  const nodes = canvas.nodes.filter(({ id }) => selected.has(id));
  const [only] = selected.size === 1 ? selected : [];
  const item = nodes.length === 1 ? on.itemOf(nodes[0]) : undefined;
  return (
    <ContextMenu label="Selection" at={at} onClose={onClose}>
      {item && (
        <MenuItem
          icon={<Icon name="open" />}
          name="Open"
          onAction={() => on.onOpen(item.id)}
        />
      )}
      {only && on.canEdit(only) && (
        <MenuItem
          icon={<Icon name="pencil" />}
          name={
            nodes.length === 0
              ? "Edit label"
              : nodes[0].type === "group"
                ? "Rename"
                : "Edit"
          }
          shortcut="↩"
          onAction={() => on.onEdit(only)}
        />
      )}
      <Submenu icon={<Icon name="palette" />} name="Colour">
        {colourItems(on)}
      </Submenu>
      {nodes.length === 0 && (
        <Submenu icon={<Icon name="arrow" />} name="Line direction">
          {directions(on)}
        </Submenu>
      )}
      {nodes.length > 1 && (
        <Submenu icon={<Icon name="align" />} name="Align">
          {alignments.map(({ id, name }) => (
            <MenuItem
              key={id}
              name={name}
              onAction={() => on.onChange(align(canvas, selected, id))}
            />
          ))}
        </Submenu>
      )}
      {nodes.length === 2 && (
        <MenuItem
          icon={<Icon name="arrow" />}
          name="Connect"
          onAction={on.onConnect}
        />
      )}
      {nodes.length > 0 && (
        <MenuItem
          icon={<Icon name="group" />}
          name="Group"
          onAction={on.onGroup}
        />
      )}
      <MenuLine />
      <MenuItem
        icon={<Icon name="fit" />}
        name="Zoom to selection"
        shortcut="⇧2"
        onAction={on.onShowSelected}
      />
      {nodes.length > 0 && (
        <MenuItem
          icon={<Icon name="copy" />}
          name="Duplicate"
          shortcut="⌘D"
          onAction={on.onDuplicate}
        />
      )}
      <MenuLine />
      <MenuItem
        icon={<Icon name="trash" />}
        name="Remove"
        shortcut="⌫"
        onAction={on.onRemove}
      />
    </ContextMenu>
  );
}
