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
  onPaper,
} from "./boardState";
import { colours } from "./colours";
import styles from "./Controls.module.css";
import type { Point } from "./geometry";
import { ShapeIcon } from "./ShapeContent";
import { hasRows, isBare, flowShapes, table, umlShapes } from "./shapes";
import type { CanvasEdge } from "../../ipc/types/CanvasEdge";
import type { Paper } from "../../ipc/types/Paper";
import type { Shape } from "../../ipc/types/Shape";
import { grown } from "./boardState";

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

export const alignments: readonly {
  readonly id: Alignment;
  readonly name: string;
}[] = [
  { id: "left", name: "Left" },
  { id: "centre", name: "Center" },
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

const papers: readonly { readonly id: Paper; readonly name: string }[] = [
  { id: "light", name: "Light" },
  { id: "dark", name: "Dark" },
];

/** The papers, as items of a menu, when pages alone are selected. */
export function paperItems({ canvas, selected, onChange }: BoardActions) {
  const chosen = [...canvas.nodes, ...canvas.edges].filter(({ id }) =>
    selected.has(id),
  );
  const now = chosen.map((part) =>
    "type" in part && part.type === "page" ? part.paper : undefined,
  );
  if (now.length === 0 || now.includes(undefined)) return undefined;
  return papers.map(({ id, name }) => (
    <MenuItem
      key={id}
      name={name}
      isCurrent={now.every((paper) => paper === id)}
      onAction={() => onChange(onPaper(canvas, selected, id))}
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

/** The shapes that can be put on the board, as items of a menu. */
export const shapeItems = (onShape: (shape: Shape) => void) => {
  const items = (shapes: typeof flowShapes) =>
    shapes.map(({ id, name }) => (
      <MenuItem
        key={id}
        icon={<ShapeIcon shape={id} />}
        name={name}
        onAction={() => onShape(id)}
      />
    ));
  return (
    <>
      <Submenu icon={<Icon name="shape" />} name="Flowchart">
        {items(flowShapes)}
      </Submenu>
      <Submenu icon={<Icon name="uml" />} name="UML">
        {items(umlShapes)}
      </Submenu>
      <MenuItem
        icon={<Icon name="table" />}
        name={table.name}
        onAction={() => onShape(table.id)}
      />
    </>
  );
};

type Relation = Pick<CanvasEdge, "fromEnd" | "toEnd" | "style"> & {
  readonly name: string;
};

/** How two classes are related, with the end that UML draws for it at the class that it is about. */
const classRelations: readonly Relation[] = [
  { name: "Association", fromEnd: "none", toEnd: "open", style: "solid" },
  { name: "Inheritance", fromEnd: "none", toEnd: "triangle", style: "solid" },
  {
    name: "Implementation",
    fromEnd: "none",
    toEnd: "triangle",
    style: "dashed",
  },
  { name: "Composition", fromEnd: "diamond", toEnd: "none", style: "solid" },
  {
    name: "Aggregation",
    fromEnd: "hollowDiamond",
    toEnd: "none",
    style: "solid",
  },
  { name: "Dependency", fromEnd: "none", toEnd: "open", style: "dashed" },
];

/** How many rows of two tables belong to each other. */
const tableRelations: readonly Relation[] = [
  { name: "One to one", fromEnd: "one", toEnd: "one", style: "solid" },
  {
    name: "One to none or one",
    fromEnd: "one",
    toEnd: "zeroOrOne",
    style: "solid",
  },
  {
    name: "One to one or more",
    fromEnd: "one",
    toEnd: "oneOrMore",
    style: "solid",
  },
  {
    name: "One to any number",
    fromEnd: "one",
    toEnd: "zeroOrMore",
    style: "solid",
  },
  {
    name: "Many to many",
    fromEnd: "zeroOrMore",
    toEnd: "zeroOrMore",
    style: "solid",
  },
];

/** What the selected lines can say, when all of them are between classes or all between tables. */
function relationItems({ canvas, selected, onChange }: BoardActions) {
  const lines = canvas.edges.filter(({ id }) => selected.has(id));
  const shapes = new Map(
    canvas.nodes.map((node) => [
      node.id,
      node.type === "shape" ? node.shape : undefined,
    ]),
  );
  const join = (shape: Shape) =>
    lines.every(
      ({ fromNode, toNode }) =>
        shapes.get(fromNode) === shape && shapes.get(toNode) === shape,
    );
  const relations = join("class")
    ? classRelations
    : join("entity")
      ? tableRelations
      : undefined;
  return relations?.map(({ name, ...relation }) => (
    <MenuItem
      key={name}
      name={name}
      isCurrent={lines.every(
        ({ fromEnd, toEnd, style }) =>
          fromEnd === relation.fromEnd &&
          toEnd === relation.toEnd &&
          style === relation.style,
      )}
      onAction={() =>
        onChange({
          ...canvas,
          edges: canvas.edges.map((edge) =>
            selected.has(edge.id) ? { ...edge, ...relation } : edge,
          ),
        })
      }
    />
  ));
}

/** What the selected shapes can be, when none of them has rows or is without words. */
function kindItems({ canvas, selected, onChange }: BoardActions) {
  const nodes = canvas.nodes.filter(({ id }) => selected.has(id));
  const shapes = nodes.map((node) =>
    node.type === "shape" && !hasRows(node.shape) && !isBare(node.shape)
      ? node.shape
      : undefined,
  );
  if (shapes.length === 0 || shapes.includes(undefined)) return undefined;
  const kinds = [...flowShapes, ...umlShapes].filter(
    ({ id }) => !hasRows(id) && !isBare(id),
  );
  return kinds.map(({ id, name }) => (
    <MenuItem
      key={id}
      icon={<ShapeIcon shape={id} />}
      name={name}
      isCurrent={shapes.every((shape) => shape === id)}
      onAction={() =>
        onChange({
          ...canvas,
          nodes: canvas.nodes.map((node) =>
            node.type === "shape" && selected.has(node.id)
              ? grown({ ...node, shape: id })
              : node,
          ),
        })
      }
    />
  ));
}

/** Which ends of the selected lines have an arrow, as items of a menu. */
export function directions({ canvas, selected, onChange }: BoardActions) {
  const lines = canvas.edges.filter(({ id }) => selected.has(id));
  const isDashed = lines.every(({ style }) => style === "dashed");
  const change = (part: Partial<CanvasEdge>) =>
    onChange({
      ...canvas,
      edges: canvas.edges.map((edge) =>
        selected.has(edge.id) ? { ...edge, ...part } : edge,
      ),
    });
  const arrows = ways.map(({ name, ...ends }) => (
    <MenuItem
      key={name}
      name={name}
      isCurrent={lines.every(
        ({ fromEnd, toEnd }) =>
          fromEnd === ends.fromEnd && toEnd === ends.toEnd,
      )}
      onAction={() => change(ends)}
    />
  ));
  return (
    <>
      {arrows}
      <MenuLine />
      <MenuItem
        name="Dashed"
        isCurrent={isDashed}
        onAction={() => change({ style: isDashed ? "solid" : "dashed" })}
      />
    </>
  );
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
