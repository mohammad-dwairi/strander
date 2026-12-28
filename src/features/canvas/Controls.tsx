import { type CSSProperties, Fragment } from "react";
import { IconButton } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { Menu, MenuItem, MenuLine } from "../../components/Menu";
import type { PressEvent } from "react-aria-components";
import { align } from "./boardState";
import {
  type BoardActions,
  alignments,
  colourItems,
  directions,
  paperItems,
  shapeItems,
} from "./BoardMenu";
import styles from "./Controls.module.css";
import { type Tool, tools } from "./tools";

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
  const papers = paperItems(on);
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
        fixedKeys="⌫"
        onPress={on.onRemove}
      />
      <Menu label="Color" trigger={<IconButton icon="palette" label="Color" />}>
        {colourItems(on)}
      </Menu>
      {papers && (
        <Menu label="Paper" trigger={<IconButton icon="paper" label="Paper" />}>
          {papers}
        </Menu>
      )}
      <IconButton
        icon="fit"
        label="Zoom to selection"
        keysOf="zoomToSelection"
        onPress={on.onShowSelected}
      />
      {only && on.canEdit(only) && (
        <IconButton
          icon="pencil"
          label={edges.length > 0 ? "Edit label" : "Edit"}
          fixedKeys="↩"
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
      {only && papers && (
        <IconButton
          icon="present"
          label="Present"
          onPress={() => on.onPresent(only)}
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
          <IconButton
            icon="group"
            label="Group"
            keysOf="groupCards"
            onPress={on.onGroup}
          />
        </>
      )}
    </div>
  );
}

export interface ToolsProps {
  readonly tool: Tool;
  readonly onTool: (tool: Tool) => void;
  /** Asks which item a new card shows. */
  readonly onPick: () => void;
  /** Asks for a text that says what is in a diagram. */
  readonly onDescribe: () => void;
  readonly isShapesOpen: boolean;
  readonly onShapesOpen: (isOpen: boolean) => void;
}

/** What the pointer does on the board, and what can be put there. */
export function Tools({
  tool,
  onTool,
  onPick,
  onDescribe,
  isShapesOpen,
  onShapesOpen,
}: ToolsProps) {
  return (
    <div role="toolbar" aria-label="Tools" className={styles.tools}>
      {tools.map((part) => (
        <Fragment key={part[0].id}>
          {part.map(({ id, icon, label, action }) => (
            <IconButton
              key={id}
              icon={icon}
              label={label}
              keysOf={action}
              aria-pressed={tool === id}
              onPress={() => onTool(id)}
            />
          ))}
          <span className={styles.line} />
        </Fragment>
      ))}
      <Menu
        label="Add a shape"
        isOpen={isShapesOpen}
        onOpenChange={onShapesOpen}
        trigger={
          <IconButton icon="shape" label="Add a shape" keysOf="canvasShape" />
        }
      >
        {shapeItems((shape) => onTool(shape))}
        <MenuLine />
        <MenuItem
          icon={<Icon name="card" />}
          name="Diagram from text…"
          onAction={onDescribe}
        />
      </Menu>
      <IconButton
        icon="document"
        label="Add an item"
        keysOf="canvasItem"
        onPress={onPick}
      />
    </div>
  );
}

export interface ViewControlsProps {
  readonly scale: number;
  readonly onZoom: (to: (scale: number) => number) => void;
  /** Called after a press with the pointer, so that the keys are for the board again. */
  readonly onPointed: () => void;
  readonly onShowAll: () => void;
  readonly hasDots: boolean;
  readonly onDots: () => void;
  /** Nothing while there is nothing to undo, or to do again. */
  readonly onUndo?: () => void;
  readonly onRedo?: () => void;
}

/** How much of the board is in sight, and the way back from a change. */
export function ViewControls({
  scale,
  onZoom,
  onPointed,
  onShowAll,
  hasDots,
  onDots,
  onUndo,
  onRedo,
}: ViewControlsProps) {
  const then =
    (act: () => void) =>
    ({ pointerType }: PressEvent) => {
      act();
      if (pointerType !== "keyboard" && pointerType !== "virtual") onPointed();
    };
  return (
    <div className={styles.view}>
      <div role="toolbar" aria-label="Zoom" className={styles.stack}>
        <IconButton
          icon="plus"
          label="Zoom in"
          keysOf="zoomIn"
          onPress={then(() => onZoom((scale) => scale * 1.25))}
        />
        <IconButton
          icon="reset"
          label={`Reset zoom, now ${Math.round(scale * 100)}%`}
          keysOf="zoomReset"
          onPress={then(() => onZoom(() => 1))}
        />
        <IconButton
          icon="fit"
          label="Zoom to fit"
          keysOf="zoomToFit"
          onPress={then(onShowAll)}
        />
        <IconButton
          icon="minus"
          label="Zoom out"
          keysOf="zoomOut"
          onPress={then(() => onZoom((scale) => scale / 1.25))}
        />
      </div>
      <div role="toolbar" aria-label="History" className={styles.stack}>
        <IconButton
          icon="undo"
          label="Undo"
          fixedKeys="⌘Z"
          isDisabled={!onUndo}
          onPress={onUndo}
        />
        <IconButton
          icon="redo"
          label="Redo"
          fixedKeys="⇧⌘Z"
          isDisabled={!onRedo}
          onPress={onRedo}
        />
      </div>
      <div role="toolbar" aria-label="Background" className={styles.stack}>
        <IconButton
          icon="dots"
          label={hasDots ? "Hide the dots" : "Show the dots"}
          keysOf="dots"
          aria-pressed={hasDots}
          onPress={then(onDots)}
        />
      </div>
    </div>
  );
}
