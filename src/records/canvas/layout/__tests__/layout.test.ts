import { describe, expect, it } from "vitest";
import type { CanvasNode } from "../../../../ipc/types/canvas-node";
import { boundsOf, doTouch, isWithin } from "../../geometry/box";
import { curveBetween, endsOf } from "../../geometry/curve";
import { lineBetween } from "../../state/connect";
import { move } from "../../state/move";
import { emptyShape } from "../../state/new-node";
import type { Parts } from "../../state/parts";
import { directionOf } from "../direction";
import { tidied } from "../layout";

const step = (id: string, x: number, y: number): CanvasNode => ({
  ...emptyShape("process"),
  id,
  name: id,
  x,
  y,
  width: 100,
  height: 44,
  colour: null,
});

const line = (from: string, to: string) =>
  lineBetween(`${from}-${to}`, [from, "bottom"], [to, "top"]);

const at = (canvas: Parts, id: string) =>
  canvas.nodes.find((node) => node.id === id)!;

const none = new Set<string>();

describe("a diagram that is tidied up", () => {
  const messy: Parts = {
    nodes: [step("a", 500, 40), step("b", 510, 50), step("c", 0, 300)],
    edges: [line("a", "b"), line("b", "c"), line("a", "c")],
  };

  it("should follow its lines downwards, and keep its corner", () => {
    const next = tidied(messy, none);

    expect(at(next, "a").y).toBeLessThan(at(next, "b").y);
    expect(at(next, "b").y).toBeLessThan(at(next, "c").y);
    expect(boundsOf(next.nodes)).toMatchObject({ x: 0, y: 40 });
  });

  it("should lead a long line around what is between", () => {
    const next = tidied(messy, none);
    const { bends } = next.edges[2];
    const between = at(next, "b");

    expect(bends).toHaveLength(2);
    for (const { x, y } of bends)
      expect(
        doTouch({ x: x - 5, y: y - 5, width: 10, height: 10 }, between),
      ).toBe(false);
  });

  it("should go to the right when its lines do", () => {
    const edges = messy.edges.map((edge) => ({
      ...edge,
      fromSide: "right" as const,
      toSide: "left" as const,
    }));
    expect(directionOf(edges)).toBe("LR");

    const next = tidied({ ...messy, edges }, none);

    expect(at(next, "a").x).toBeLessThan(at(next, "b").x);
    expect(next.edges[0]).toMatchObject({ fromSide: "right", toSide: "left" });
  });

  it("should leave alone what is not chosen", () => {
    const other = step("d", 0, 900);
    const next = tidied(
      { nodes: [...messy.nodes, other], edges: messy.edges },
      new Set(["a", "b"]),
    );

    expect(at(next, "c")).toBe(messy.nodes[2]);
    expect(at(next, "d")).toBe(other);
    expect(at(next, "a").y).toBeLessThan(at(next, "b").y);
  });

  it("should keep in a group what is in it, and nothing else", () => {
    const group: CanvasNode = {
      type: "group",
      id: "g",
      x: 480,
      y: 20,
      width: 200,
      height: 120,
      colour: null,
      label: "Both",
    };
    const next = tidied({ ...messy, nodes: [group, ...messy.nodes] }, none);

    expect(isWithin(at(next, "a"), at(next, "g"))).toBe(true);
    expect(isWithin(at(next, "b"), at(next, "g"))).toBe(true);
    expect(doTouch(at(next, "c"), at(next, "g"))).toBe(false);
  });

  it("should cover nothing with anything, whatever the lines are", () => {
    const nodes = Array.from({ length: 60 }, (_, at) =>
      step(`n${at}`, (at * 37) % 500, (at * 53) % 400),
    );
    const edges = Array.from({ length: 80 }, (_, at) => ({
      ...line(`n${(at * 7) % 60}`, `n${(at * 11 + 3) % 60}`),
      id: `e${at}`,
      label: at % 5 === 0 ? "with some words" : "",
    }));
    const next = tidied({ nodes, edges }, none);

    for (const one of next.nodes)
      for (const other of next.nodes)
        if (one !== other) expect(doTouch(one, other)).toBe(false);
  });
});

describe("a diagram that is made to take long", () => {
  it("should be laid out soon, with its longest lines straight", () => {
    const count = 500;
    const nodes = Array.from({ length: count }, (_, at) =>
      step(`n${at}`, 0, 0),
    );
    const edges = [
      ...nodes.slice(1).map((_, at) => line(`n${at}`, `n${at + 1}`)),
      ...Array.from({ length: 500 }, (_, at) => ({
        ...line(`n${at % 10}`, `n${count - 1 - (at % 12)}`),
        id: `long ${at}`,
      })),
    ];
    const start = performance.now();
    const next = tidied({ nodes, edges }, none);

    expect(performance.now() - start).toBeLessThan(3_000);
    expect(next.edges.at(-1)!.bends).toEqual([]);
    expect(at(next, "n0").y).toBeLessThan(at(next, "n499").y);
  });
});

describe("the way of a line", () => {
  const next = tidied(
    {
      nodes: [step("a", 0, 0), step("b", 0, 100), step("c", 0, 200)],
      edges: [line("a", "b"), line("b", "c"), line("a", "c")],
    },
    none,
  );

  it("should go with both its nodes, and be straight again when one leaves", () => {
    const both = move(next, new Set(["a", "b", "c"]), { x: 10, y: 20 });
    const one = move(next, new Set(["c"]), { x: 10, y: 20 });

    expect(both.edges[2].bends[0]).toEqual({
      x: next.edges[2].bends[0].x + 10,
      y: next.edges[2].bends[0].y + 20,
    });
    expect(one.edges[2].bends).toEqual([]);
  });

  it("should be drawn from side to side", () => {
    const { from, to } = endsOf(next.edges[2], at(next, "a"), at(next, "c"));
    expect(curveBetween(from, to, next.edges[2].bends).path).toMatch(
      /^M[\d.]+,[\d.]+( C[\d.,\s]+){3}$/,
    );
  });
});
