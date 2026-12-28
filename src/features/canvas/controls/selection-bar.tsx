import type { CSSProperties } from "react";
import { IconButton, Menu, MenuItem } from "../../../components/controls";
import { align } from "../../../records/canvas";
import {
  alignments,
  type BoardActions,
  colourItems,
  directions,
  paperItems,
} from "../menu";
import styles from "./controls.module.css";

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
