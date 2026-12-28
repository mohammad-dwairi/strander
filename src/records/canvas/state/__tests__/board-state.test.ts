import { describe, expect, it } from "vitest";
import type { Canvas } from "../../../../ipc/types/canvas";
import type { CanvasNode } from "../../../../ipc/types/canvas-node";
import { doTouch } from "../../geometry/box";
import { align } from "../align";
import { remove, toFront, withContents } from "../change-nodes";
import { colour, colourOf } from "../colour";
import { connect } from "../connect";
import { freeSpot, openSpot } from "../free-spot";
import { hasRoomFor, MOST_NODES } from "../limits";
import { move } from "../move";
import { around, copyOf, pick } from "../parts";

const card = (id: string, x: number, y: number, text = id): CanvasNode => ({
  type: "text",
  id,
  x,
  y,
  width: 100,
  height: 60,
  colour: null,
  text,
});

const group = (id: string, x: number, y: number, size: number): CanvasNode => ({
  type: "group",
  id,
  x,
  y,
  width: size,
  height: size,
  colour: null,
  label: id,
});

const canvas = (...nodes: CanvasNode[]): Canvas => ({
  nodes,
  edges: [],
  background: "dots",
});

const ids = (...some: string[]) => new Set(some);

const spots = ({ nodes }: Pick<Canvas, "nodes">) =>
  nodes.map(({ id, x, y }) => [id, x, y]);

describe("a group", () => {
  const nodes = [
    group("all", 0, 0, 500),
    group("inner", 20, 20, 200),
    card("in", 40, 40),
    card("over the edge", 450, 40),
  ];

  it("should take what lies wholly in it along, and nothing else", () => {
    expect(withContents(nodes, ids("all"))).toEqual(ids("all", "inner", "in"));
    expect(withContents(nodes, ids("in"))).toEqual(ids("in"));
  });

  it("should leave its cards when it is removed", () => {
    expect(spots(remove(canvas(...nodes), ids("all"))).length).toBe(3);
  });

  it("should be made around cards with room for the names of items", () => {
    const item: CanvasNode = {
      type: "item",
      id: "item",
      x: 0,
      y: 0,
      width: 100,
      height: 60,
      colour: null,
      itemId: "other",
    };

    expect(around([card("a", 0, 0)])).toEqual({
      x: -20,
      y: -20,
      width: 140,
      height: 100,
    });
    expect(around([item])).toMatchObject({ y: -40, height: 120 });
    expect(around([])).toBeUndefined();
  });
});

describe("a change of the board", () => {
  const [a, b, c] = [card("a", 0, 0), card("b", 300, 0), card("c", 600, 200)];
  const joined = connect(connect(canvas(a, b, c), "ab", a, b), "bc", b, c);

  it("should take the lines of a card away with it", () => {
    const { nodes, edges } = remove(joined, ids("a"));

    expect(nodes.map(({ id }) => id)).toEqual(["b", "c"]);
    expect(edges.map(({ id }) => id)).toEqual(["bc"]);
    expect(remove(joined, ids("ab")).nodes).toHaveLength(3);
  });

  it("should copy the lines between the copied cards, with new ids", () => {
    let last = 0;
    const some = pick(joined, ids("a", "b"));

    const copy = copyOf(some, { x: 40, y: 40 }, () => `new-${++last}`);

    expect(spots(copy)).toEqual([
      ["new-1", 40, 40],
      ["new-2", 340, 40],
    ]);
    expect(copy.edges).toMatchObject([
      { id: "new-3", fromNode: "new-1", toNode: "new-2" },
    ]);
  });

  it("should keep everything within what the core takes", () => {
    const [node] = move(canvas(a), ids("a"), { x: 5e6, y: 0.4 }).nodes;

    expect(node).toMatchObject({ x: 1_000_000, y: 0 });
    const full = canvas(
      ...Array.from({ length: MOST_NODES }, (_, at) => card(`${at}`, at, 0)),
    );
    expect(hasRoomFor(full, canvas(a))).toBe(false);
    expect(hasRoomFor(canvas(a), canvas(b))).toBe(true);
    expect(
      hasRoomFor(canvas(card("a", 0, 0, "x".repeat(200_000))), canvas(b)),
    ).toBe(false);
  });

  it("should put what is moved above the others", () => {
    expect(spots(toFront(joined, ids("a"))).map(([id]) => id)).toEqual([
      "b",
      "c",
      "a",
    ]);
  });

  it("should colour cards and lines, and say which colour all have", () => {
    const red = colour(joined, ids("a", "ab"), "red");

    expect(colourOf(red, ids("a", "ab"))).toBe("red");
    expect(colourOf(red, ids("a", "b"))).toBeUndefined();
    expect(colourOf(red, ids("b"))).toBeNull();
  });
});

describe("cards in line", () => {
  it("should share an edge, or stand in a row", () => {
    const board = canvas(card("b", 300, 50), card("a", 0, 0));
    const both = ids("a", "b");

    expect(spots(align(board, both, "top"))).toEqual([
      ["b", 300, 0],
      ["a", 0, 0],
    ]);
    expect(spots(align(board, both, "row"))).toEqual([
      ["b", 140, 0],
      ["a", 0, 0],
    ]);
  });
});

describe("a new card", () => {
  it("should never cover another one whole", () => {
    expect(
      freeSpot([card("a", 0, 0), card("b", 40, 40)], { x: 0, y: 0 }),
    ).toEqual({ x: 80, y: 80 });
  });

  it("should go where nothing is, near the middle of what is in sight", () => {
    const seen = { x: 0, y: 0, width: 800, height: 600 };
    const size = { width: 100, height: 60 };
    const nodes = [card("a", 350, 270)];

    const spot = openSpot(nodes, size, seen);

    expect(doTouch({ ...spot, ...size }, nodes[0])).toBe(false);
    expect(openSpot([], size, seen)).toEqual({ x: 360, y: 280 });
    // Where no room is left, it is the middle.
    expect(openSpot([group("all", 100, 100, 5000)], size, seen)).toBeDefined();
  });
});
