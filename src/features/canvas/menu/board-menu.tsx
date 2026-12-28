import {
  ContextMenu,
  Icon,
  MenuItem,
  MenuLine,
  Submenu,
} from "../../../components/controls";
import { align, type Point } from "../../../records/canvas";
import type { Spot } from "../board";
import { alignments, directions } from "./arrange-items";
import type { BoardActions } from "./board-actions";
import { colourItems, paperItems } from "./colour-items";
import { relationItems } from "./relation-items";
import { kindItems, shapeItems } from "./shape-items";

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
        icon={<Icon name="sheet" />}
        name="Add a sheet"
        onAction={() => on.onNewPage(spot)}
      />
      <MenuItem
        icon={<Icon name="document" />}
        name="Add an item…"
        onAction={() => on.onPick(spot)}
      />
      <Submenu icon={<Icon name="shape" />} name="Add a shape">
        {shapeItems((shape) => on.onShape(shape, spot))}
      </Submenu>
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
        <MenuItem
          icon={<Icon name="card" />}
          name="Diagram from text…"
          onAction={on.onDescribe}
        />
        <MenuLine />
        <MenuItem
          icon={<Icon name="undo" />}
          name="Undo"
          fixedKeys="⌘Z"
          isDisabled={!on.onUndo}
          onAction={() => on.onUndo?.()}
        />
        <MenuItem
          icon={<Icon name="redo" />}
          name="Redo"
          fixedKeys="⇧⌘Z"
          isDisabled={!on.onRedo}
          onAction={() => on.onRedo?.()}
        />
        <MenuLine />
        <MenuItem
          icon={<Icon name="tidy" />}
          name="Tidy up"
          isDisabled={!on.onTidy}
          onAction={() => on.onTidy?.()}
        />
        <MenuItem
          icon={<Icon name="fit" />}
          name="Zoom to fit"
          keysOf="zoomToFit"
          onAction={on.onShowAll}
        />
        <MenuItem
          icon={<Icon name="dots" />}
          name="Dots in the background"
          keysOf="dots"
          isCurrent={canvas.background === "dots"}
          onAction={on.onDots}
        />
      </ContextMenu>
    );

  const nodes = canvas.nodes.filter(({ id }) => selected.has(id));
  const [only] = selected.size === 1 ? selected : [];
  const item = nodes.length === 1 ? on.itemOf(nodes[0]) : undefined;
  const relations = nodes.length === 0 ? relationItems(on) : undefined;
  const kinds = kindItems(on);
  const papers = paperItems(on);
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
          fixedKeys="↩"
          onAction={() => on.onEdit(only)}
        />
      )}
      {only && papers && (
        <MenuItem
          icon={<Icon name="present" />}
          name="Present"
          onAction={() => on.onPresent(only)}
        />
      )}
      <Submenu icon={<Icon name="palette" />} name="Color">
        {colourItems(on)}
      </Submenu>
      {papers && (
        <Submenu icon={<Icon name="paper" />} name="Paper">
          {papers}
        </Submenu>
      )}
      {kinds && (
        <Submenu icon={<Icon name="shape" />} name="Shape">
          {kinds}
        </Submenu>
      )}
      {relations && (
        <Submenu icon={<Icon name="uml" />} name="Relation">
          {relations}
        </Submenu>
      )}
      {nodes.length === 0 && (
        <Submenu icon={<Icon name="arrow" />} name="Line direction">
          {directions(on)}
        </Submenu>
      )}
      {relations && only && (
        <>
          <MenuItem
            icon={<Icon name="pencil" />}
            name="Edit label at start"
            onAction={() => on.onEdit(only, "from")}
          />
          <MenuItem
            icon={<Icon name="pencil" />}
            name="Edit label at end"
            onAction={() => on.onEdit(only, "to")}
          />
        </>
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
      {nodes.length > 1 && on.onTidy && (
        <MenuItem
          icon={<Icon name="tidy" />}
          name="Tidy up"
          onAction={on.onTidy}
        />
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
          keysOf="groupCards"
          onAction={on.onGroup}
        />
      )}
      <MenuLine />
      <MenuItem
        icon={<Icon name="fit" />}
        name="Zoom to selection"
        keysOf="zoomToSelection"
        onAction={on.onShowSelected}
      />
      {nodes.length > 0 && (
        <MenuItem
          icon={<Icon name="copy" />}
          name="Duplicate"
          keysOf="duplicateCards"
          onAction={on.onDuplicate}
        />
      )}
      <MenuLine />
      <MenuItem
        icon={<Icon name="trash" />}
        name="Remove"
        fixedKeys="⌫"
        onAction={on.onRemove}
      />
    </ContextMenu>
  );
}
