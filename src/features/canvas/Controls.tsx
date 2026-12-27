import type { CSSProperties } from "react";
import { IconButton } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { Menu, MenuItem, MenuLine } from "../../components/Menu";
import { Button } from "react-aria-components";
import { align } from "./boardState";
import {
  type BoardActions,
  alignments,
  colourItems,
  directions,
  shapeItems,
} from "./BoardMenu";
import styles from "./Controls.module.css";

/** The room that the bar takes above what is selected, in pixels. */
const ABOVE = 50;
/** Half of the widest bar, which stays whole at the edges of the board. */
const HALF = 142;

export interface SelectionBarProps {
  /** The middle of what is selected, and its upper edge. */
  readonly left: number;
  readonly top: number;
  /** The width of the board. */
  readonly width: number;
  readonly on: BoardActions;
}

/** What is done most with what is selected, above it. */
export function SelectionBar({ left, top, width, on }: SelectionBarProps) {
  const { canvas, selected, itemOf } = on;
  const nodes = canvas.nodes.filter(({ id }) => selected.has(id));
  const edges = canvas.edges.filter(({ id }) => selected.has(id));
  const [only] = selected.size === 1 ? selected : [];
  const [node] = nodes;
  const item = nodes.length === 1 ? itemOf(node) : undefined;
  const place: CSSProperties = {
    left: Math.max(HALF, Math.min(left, width - HALF)),
    top: Math.max(8, top - ABOVE),
  };
  return (
    <div
      role="toolbar"
      aria-label="Selection"
      className={styles.selection}
      style={place}
    >
      <IconButton
        icon="trash"
        label="Remove"
        shortcut="⌫"
        onPress={on.onRemove}
      />
      <Menu
        label="Colour"
        trigger={<IconButton icon="palette" label="Colour" />}
      >
        {colourItems(on)}
      </Menu>
      <IconButton
        icon="fit"
        label="Zoom to selection"
        shortcut="⇧2"
        onPress={on.onShowSelected}
      />
      {only && on.canEdit(only) && (
        <IconButton
          icon="pencil"
          label={edges.length > 0 ? "Edit label" : "Edit"}
          shortcut="↩"
          onPress={() => on.onEdit(only)}
        />
      )}
      {item && (
        <IconButton
          icon="open"
          label="Open"
          onPress={() => on.onOpen(item.id)}
        />
      )}
      {edges.length > 0 && nodes.length === 0 && (
        <Menu
          label="Line direction"
          trigger={<IconButton icon="arrow" label="Line direction" />}
        >
          {directions(on)}
        </Menu>
      )}
      {nodes.length > 1 && (
        <>
          <Menu
            label="Align"
            trigger={<IconButton icon="align" label="Align" />}
          >
            {alignments.map(({ id, name }) => (
              <MenuItem
                key={id}
                name={name}
                onAction={() => on.onChange(align(canvas, selected, id))}
              />
            ))}
          </Menu>
          {on.onTidy && (
            <IconButton icon="tidy" label="Tidy up" onPress={on.onTidy} />
          )}
          <IconButton icon="group" label="Group" onPress={on.onGroup} />
        </>
      )}
    </div>
  );
}

export interface ToolsProps {
  readonly on: BoardActions;
  readonly onWrite: () => void;
  readonly onPick: () => void;
}

/** What can be put on the board. */
export function Tools({ on, onWrite, onPick }: ToolsProps) {
  return (
    <div role="toolbar" aria-label="Add" className={styles.tools}>
      <button
        type="button"
        aria-label="Add a card"
        className={styles.tool}
        onClick={onWrite}
      >
        <Icon name="card" />
        Card
      </button>
      <button
        type="button"
        aria-label="Add an item"
        className={styles.tool}
        onClick={onPick}
      >
        <Icon name="document" />
        Item
      </button>
      <Menu
        label="Add a shape"
        trigger={
          <Button aria-label="Add a shape" className={styles.tool}>
            <Icon name="shape" />
            Shape
          </Button>
        }
      >
        {shapeItems(on, {})}
        <MenuLine />
        <MenuItem
          icon={<Icon name="card" />}
          name="Diagram from text…"
          onAction={on.onDescribe}
        />
      </Menu>
    </div>
  );
}

export interface ViewControlsProps {
  readonly scale: number;
  readonly onZoom: (to: (scale: number) => number) => void;
  readonly onShowAll: () => void;
  /** Nothing while there is nothing to undo, or to do again. */
  readonly onUndo?: () => void;
  readonly onRedo?: () => void;
}

/** How much of the board is in sight, and the way back from a change. */
export function ViewControls({
  scale,
  onZoom,
  onShowAll,
  onUndo,
  onRedo,
}: ViewControlsProps) {
  return (
    <div className={styles.view}>
      <div role="toolbar" aria-label="Zoom" className={styles.stack}>
        <IconButton
          icon="plus"
          label="Zoom in"
          onPress={() => onZoom((scale) => scale * 1.25)}
        />
        <IconButton
          icon="reset"
          label={`Reset zoom, now ${Math.round(scale * 100)}%`}
          onPress={() => onZoom(() => 1)}
        />
        <IconButton
          icon="fit"
          label="Zoom to fit"
          shortcut="⇧1"
          onPress={onShowAll}
        />
        <IconButton
          icon="minus"
          label="Zoom out"
          onPress={() => onZoom((scale) => scale / 1.25)}
        />
      </div>
      <div role="toolbar" aria-label="History" className={styles.stack}>
        <IconButton
          icon="undo"
          label="Undo"
          shortcut="⌘Z"
          isDisabled={!onUndo}
          onPress={onUndo}
        />
        <IconButton
          icon="redo"
          label="Redo"
          shortcut="⇧⌘Z"
          isDisabled={!onRedo}
          onPress={onRedo}
        />
      </div>
    </div>
  );
}
