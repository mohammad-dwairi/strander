import type { Bend } from "../../ipc/types/Bend";
import type { Canvas } from "../../ipc/types/Canvas";
import type { CanvasColour } from "../../ipc/types/CanvasColour";
import type { CanvasEdge } from "../../ipc/types/CanvasEdge";
import type { CanvasNode } from "../../ipc/types/CanvasNode";
import type { Paper } from "../../ipc/types/Paper";
import type { Shape } from "../../ipc/types/Shape";
import type { Side } from "../../ipc/types/Side";
import {
  type Box,
  boundsOf,
  doTouch,
  GRID,
  isWithin,
  nearestSides,
  type Point,
  toGrid,
} from "./geometry";
import { fitted, LEAST } from "./shapes";

/** The most that a canvas holds. The core refuses more. */
export const MOST_NODES = 500;
export const MOST_EDGES = 1000;
export const MOST_TEXT = 200_000;
/** How far from the middle of the board anything can be. */
const FARTHEST = 1_000_000;

export type Ids = ReadonlySet<string>;
/** Nodes and the lines between them: all of a canvas, or some that are not on one yet. */
export type Parts = Pick<Canvas, "nodes" | "edges">;

export const isGroup = (node: CanvasNode) => node.type === "group";

/** The size that a node has first, and the one that it keeps at least. */
export const firstSize = {
  text: { width: 260, height: 80 },
  /** As high and wide as a sheet of A4. It gets higher with its text. */
  page: { width: 760, height: 1080 },
  item: { width: 400, height: 400 },
  group: { width: 400, height: 300 },
} as const;
export const leastSize = ({ type }: Pick<CanvasNode, "type">): Point =>
  type === "shape"
    ? { x: LEAST, y: LEAST }
    : type === "page"
      ? { x: 320, y: 200 }
      : { x: 80, y: 40 };

/** A shape without words. */
export const emptyShape = (shape: Shape) => ({
  type: "shape" as const,
  shape,
  name: "",
  stereotype: "",
  fields: [] as string[],
  methods: [] as string[],
});

export const place = (value: number) =>
  Math.round(Math.min(FARTHEST, Math.max(-FARTHEST, value)));

const placed = <Node extends CanvasNode>(node: Node, box: Partial<Box>) => {
  const whole = { ...node, ...box };
  return {
    ...whole,
    x: place(whole.x),
    y: place(whole.y),
    width: Math.round(whole.width),
    height: Math.round(whole.height),
  };
};

/** How much is written on a node. */
export function lengthOf(node: CanvasNode) {
  switch (node.type) {
    case "text":
    case "page":
      return node.text.length;
    case "group":
      return node.label.length;
    case "item":
      return 0;
    case "shape":
      return [node.name, node.stereotype, ...node.fields, ...node.methods].join(
        "",
      ).length;
  }
}

/** Every text of a canvas, to be counted against the most of it. */
export const textLength = ({ nodes, edges }: Parts) =>
  nodes.reduce(
    (sum, node) => sum + lengthOf(node),
    edges.reduce(
      (sum, { label, fromLabel, toLabel }) =>
        sum + label.length + fromLabel.length + toLabel.length,
      0,
    ),
  );

/** The nodes that move together: the chosen ones, and what lies wholly in a chosen group. */
export function withContents(nodes: readonly CanvasNode[], ids: Ids): Ids {
  const groups = nodes.filter((node) => isGroup(node) && ids.has(node.id));
  const inside = nodes.filter((node) =>
    groups.some((group) => group !== node && isWithin(node, group)),
  );
  return new Set([...ids, ...inside.map(({ id }) => id)]);
}

export const change = (
  canvas: Canvas,
  id: string,
  to: (node: CanvasNode) => CanvasNode,
): Canvas => ({
  ...canvas,
  nodes: canvas.nodes.map((node) => (node.id === id ? to(node) : node)),
});

export const changeEdge = (
  canvas: Canvas,
  id: string,
  part: Partial<CanvasEdge>,
): Canvas => ({
  ...canvas,
  edges: canvas.edges.map((edge) =>
    edge.id === id ? { ...edge, ...part } : edge,
  ),
});

/** Gives a node another place and size. */
export const putNode = (canvas: Canvas, id: string, box: Partial<Box>) =>
  change(canvas, id, (node) => placed(node, box));

/** Makes a shape large enough for what is written on it. */
export const grown = (node: CanvasNode): CanvasNode => {
  if (node.type !== "shape") return node;
  const least = fitted(node);
  const width = Math.max(node.width, least.width);
  const height = Math.max(node.height, least.height);
  // It grows around its middle, so that the lines that meet it there stay straight.
  return placed(node, {
    x: node.x - (width - node.width) / 2,
    width,
    height,
  });
};

const shifted = (bends: readonly Bend[], by: Point): Bend[] =>
  bends.map(({ x, y }) => ({ x: place(x + by.x), y: place(y + by.y) }));

/** A line of which one end moves away is not led around other nodes any more: that way was for where it was. */
const follow = (edge: CanvasEdge, ids: Ids, by: Point): CanvasEdge => {
  const ends = [edge.fromNode, edge.toNode].filter((id) => ids.has(id));
  if (edge.bends.length === 0 || ends.length === 0) return edge;
  return {
    ...edge,
    bends: ends.length === 2 ? shifted(edge.bends, by) : [],
  };
};

export const move = <Some extends Parts>(
  canvas: Some,
  ids: Ids,
  by: Point,
): Some => ({
  ...canvas,
  edges: canvas.edges.map((edge) => follow(edge, ids, by)),
  nodes: canvas.nodes.map((node) =>
    ids.has(node.id)
      ? placed(node, { x: node.x + by.x, y: node.y + by.y })
      : node,
  ),
});

/** Puts nodes above all the others, in the order they have. */
export const toFront = (canvas: Canvas, ids: Ids): Canvas => ({
  ...canvas,
  nodes: [
    ...canvas.nodes.filter(({ id }) => !ids.has(id)),
    ...canvas.nodes.filter(({ id }) => ids.has(id)),
  ],
});

/** Takes away nodes and lines, with every line that led to one of the nodes. */
export const remove = (canvas: Canvas, ids: Ids): Canvas => ({
  ...canvas,
  nodes: canvas.nodes.filter(({ id }) => !ids.has(id)),
  edges: canvas.edges.filter(
    ({ id, fromNode, toNode }) =>
      !ids.has(id) && !ids.has(fromNode) && !ids.has(toNode),
  ),
});

export const lineBetween = (
  id: string,
  [fromNode, fromSide]: readonly [string, Side],
  [toNode, toSide]: readonly [string, Side],
): CanvasEdge => ({
  id,
  fromNode,
  fromSide,
  fromEnd: "none",
  toNode,
  toSide,
  toEnd: "arrow",
  colour: null,
  label: "",
  style: "solid",
  fromLabel: "",
  toLabel: "",
  bends: [],
});

/** What a new line between two nodes says first: a reference between two tables, and an association between classes. */
export function usualEnds(
  from?: CanvasNode,
  to?: CanvasNode,
): Pick<CanvasEdge, "fromEnd" | "toEnd"> {
  const are = (shape: Shape) =>
    [from, to].every((node) => node?.type === "shape" && node.shape === shape);
  if (are("entity")) return { fromEnd: "one", toEnd: "zeroOrMore" };
  return { fromEnd: "none", toEnd: are("class") ? "open" : "arrow" };
}

/** Joins two nodes on their nearest sides. */
export function connect(
  canvas: Canvas,
  id: string,
  from: CanvasNode,
  to: CanvasNode,
): Canvas {
  const [fromSide, toSide] = nearestSides(from, to);
  const line = lineBetween(id, [from.id, fromSide], [to.id, toSide]);
  return {
    ...canvas,
    edges: [...canvas.edges, { ...line, ...usualEnds(from, to) }],
  };
}

/** Gives nodes and lines a colour, or takes it away. */
export const colour = (
  canvas: Canvas,
  ids: Ids,
  colour: CanvasColour | null,
): Canvas => ({
  ...canvas,
  nodes: canvas.nodes.map((node) =>
    ids.has(node.id) ? { ...node, colour } : node,
  ),
  edges: canvas.edges.map((edge) =>
    ids.has(edge.id) ? { ...edge, colour } : edge,
  ),
});

/** Lays the text of the chosen pages on another paper. */
export const onPaper = (canvas: Canvas, ids: Ids, paper: Paper): Canvas => ({
  ...canvas,
  nodes: canvas.nodes.map((node) =>
    node.type === "page" && ids.has(node.id) ? { ...node, paper } : node,
  ),
});

/** The colour that all of them have, null for none, or nothing when they differ. */
export function colourOf({ nodes, edges }: Canvas, ids: Ids) {
  const colours = new Set(
    [...nodes, ...edges]
      .filter(({ id }) => ids.has(id))
      .map(({ colour }) => colour),
  );
  return colours.size === 1 ? [...colours][0] : undefined;
}

/** Some of a canvas: its chosen nodes with what lies in them, and the lines between these. */
export function pick(canvas: Parts, ids: Ids): Parts {
  const all = withContents(canvas.nodes, ids);
  return {
    nodes: canvas.nodes.filter(({ id }) => all.has(id)),
    edges: canvas.edges.filter(
      ({ fromNode, toNode }) => all.has(fromNode) && all.has(toNode),
    ),
  };
}

/** The same again, with ids of its own. */
export function copyOf(some: Parts, by: Point, newId: () => string): Parts {
  const ids = new Map(some.nodes.map(({ id }) => [id, newId()]));
  return {
    nodes: some.nodes.map((node) =>
      placed(
        { ...node, id: ids.get(node.id)! },
        { x: node.x + by.x, y: node.y + by.y },
      ),
    ),
    edges: some.edges.map((edge) => ({
      ...edge,
      bends: shifted(edge.bends, by),
      id: newId(),
      fromNode: ids.get(edge.fromNode)!,
      toNode: ids.get(edge.toNode)!,
    })),
  };
}

/** Puts some of a canvas into another one, which has none of its ids. */
export const join = (canvas: Canvas, some: Parts): Canvas => ({
  ...canvas,
  nodes: [...canvas.nodes, ...some.nodes],
  edges: [...canvas.edges, ...some.edges],
});

export const hasRoomFor = (canvas: Canvas, some: Parts) =>
  canvas.nodes.length + some.nodes.length <= MOST_NODES &&
  canvas.edges.length + some.edges.length <= MOST_EDGES &&
  textLength(canvas) + textLength(some) <= MOST_TEXT;

/** The box of a group around some nodes, with a margin that keeps its name off them. */
export function around(nodes: readonly CanvasNode[]): Box | undefined {
  const bounds = boundsOf(nodes);
  // The name of an item stands above its card.
  const isNamed = nodes.some((node) => node.type === "item");
  const top = isNamed ? 2 * GRID : GRID;
  return (
    bounds && {
      x: bounds.x - GRID,
      y: bounds.y - top,
      width: bounds.width + 2 * GRID,
      height: bounds.height + top + GRID,
    }
  );
}

export type Alignment =
  "left" | "centre" | "right" | "top" | "middle" | "bottom" | "row" | "column";

/** Puts nodes in line with an edge or the middle of all of them, or one after another with the same room between. */
export function align(canvas: Canvas, ids: Ids, alignment: Alignment): Canvas {
  const chosen = canvas.nodes.filter(({ id }) => ids.has(id));
  const all = boundsOf(chosen);
  if (!all) return canvas;
  const to = new Map<string, Point>();
  if (alignment === "row" || alignment === "column") {
    const [axis, size] =
      alignment === "row"
        ? (["x", "width"] as const)
        : (["y", "height"] as const);
    const across = axis === "x" ? "y" : "x";
    let next = all[axis];
    for (const node of chosen.toSorted((a, b) => a[axis] - b[axis])) {
      to.set(node.id, { x: 0, y: 0, [axis]: next, [across]: all[across] });
      next += node[size] + 2 * GRID;
    }
  } else
    for (const { id, x, y, width, height } of chosen)
      to.set(
        id,
        {
          left: { x: all.x, y },
          centre: { x: all.x + (all.width - width) / 2, y },
          right: { x: all.x + all.width - width, y },
          top: { x, y: all.y },
          middle: { x, y: all.y + (all.height - height) / 2 },
          bottom: { x, y: all.y + all.height - height },
        }[alignment],
      );
  // What lies in a group goes with it.
  return chosen.reduce((canvas, node) => {
    const { x, y } = to.get(node.id)!;
    const by = { x: x - node.x, y: y - node.y };
    const inside = [...withContents(canvas.nodes, new Set([node.id]))];
    const own = inside.filter((id) => id === node.id || !ids.has(id));
    return move(canvas, new Set(own), by);
  }, canvas);
}

/** A free spot for a node near a point: another node that was added there before is never covered whole. */
export function freeSpot(nodes: readonly CanvasNode[], { x, y }: Point): Point {
  let spot = { x, y };
  while (nodes.some((node) => node.x === spot.x && node.y === spot.y))
    spot = { x: spot.x + 2 * GRID, y: spot.y + 2 * GRID };
  return spot;
}

/**
 * Where a box covers nothing, as near to the middle of what is in sight as it can be. Where all of that is taken, it is
 * the middle. `lines` are boxes that it keeps off too.
 */
export function openSpot(
  nodes: readonly CanvasNode[],
  { width, height }: { readonly width: number; readonly height: number },
  seen: Box,
  lines: readonly Box[] = [],
): Point {
  const middle = {
    x: seen.x + (seen.width - width) / 2,
    y: seen.y + (seen.height - height) / 2,
  };
  const isOpen = ({ x, y }: Point) => {
    // The name above an item needs room too.
    const box = {
      x: x - GRID,
      y: y - 2 * GRID,
      width: width + 2 * GRID,
      height: height + 4 * GRID,
    };
    return (
      nodes.every(
        (node) => !doTouch(box, node) || (isGroup(node) && isWithin(box, node)),
      ) && !lines.some((line) => doTouch(box, line))
    );
  };
  const step = Math.max(2 * GRID, Math.max(seen.width, seen.height) / 40);
  let best: { readonly spot: Point; readonly far: number } | undefined;
  for (let x = seen.x + GRID; x + width < seen.x + seen.width; x += step)
    for (
      let y = seen.y + 2 * GRID;
      y + height < seen.y + seen.height;
      y += step
    ) {
      const spot = { x: toGrid(x), y: toGrid(y) };
      const far = Math.hypot(spot.x - middle.x, spot.y - middle.y);
      if ((!best || far < best.far) && isOpen(spot)) best = { spot, far };
    }
  const spot = { x: toGrid(middle.x), y: toGrid(middle.y) };
  return isOpen(spot) ? spot : (best?.spot ?? freeSpot(nodes, spot));
}
