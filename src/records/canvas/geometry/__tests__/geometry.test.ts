import { describe, expect, it } from "vitest";
import { lineBetween } from "../../state/connect";
import { boundsOf } from "../box";
import { curveBetween, endsOf } from "../curve";
import { resized } from "../resize";
import { nearestSide, nearestSides } from "../sides";
import { snapMoved } from "../snap";

const box = (x: number, y: number, width = 100, height = 60) => ({
  x,
  y,
  width,
  height,
});

describe("what is on the board", () => {
  it("should have one box around all, and none around nothing", () => {
    expect(boundsOf([box(0, 0), box(-40, 200)])).toEqual(box(-40, 0, 140, 260));
    expect(boundsOf([])).toBeUndefined();
  });
});

describe("a line", () => {
  it("should be drawn between the sides that are nearest", () => {
    expect(nearestSides(box(0, 0), box(300, 0))).toEqual(["right", "left"]);
    expect(nearestSides(box(0, 300), box(0, 0))).toEqual(["top", "bottom"]);
    expect(nearestSide(box(0, 0), { x: 50, y: 90 })).toBe("bottom");
  });

  it("should leave a side straight, and have its label in the middle", () => {
    const { path, middle } = curveBetween(
      { point: { x: 0, y: 0 }, side: "right", end: "none" },
      { point: { x: 200, y: 100 }, side: "left", end: "none" },
    );

    expect(path).toMatch(/^M0,0 C\d[\d.]*,0 /);
    expect(middle).toEqual({ x: 100, y: 50 });
  });

  it("should pass its bends straight, and have its label on the middle one", () => {
    const { path, middle } = curveBetween(
      { point: { x: 0, y: 0 }, side: "bottom", end: "none" },
      { point: { x: 0, y: 300 }, side: "top", end: "none" },
      [
        { x: 80, y: 100 },
        { x: 80, y: 150 },
        { x: 80, y: 200 },
      ],
    );

    expect(path).toContain("C80,125 80,125 80,150");
    expect(middle).toEqual({ x: 80, y: 150 });
  });

  it("should leave and reach a node at two spots of a side when it leads back to it", () => {
    const line = {
      ...lineBetween("line", ["one", "right"], ["one", "right"]),
      toEnd: "arrow",
    } as const;
    const { from, to } = endsOf(line, box(0, 0), box(0, 0));

    expect(from.point.x).toBe(100);
    expect(to.point.x).toBe(100);
    expect(Math.abs(from.point.y - to.point.y)).toBe(28);
    expect(curveBetween(from, to).middle.x).toBeGreaterThan(130);
  });
});

describe("a card that is moved", () => {
  it("should fall in line with one that is near, and show the line", () => {
    const { box: moved, guides } = snapMoved(box(103, 207), [box(100, 0)], 6);

    expect(moved).toMatchObject({ x: 100, y: 200 });
    expect(guides).toEqual([{ axis: "x", at: 100, from: 0, to: 260 }]);
  });

  it("should fall onto the grid when nothing is near", () => {
    const { box: moved, guides } = snapMoved(box(108, 93), [box(900, 900)], 6);

    expect(moved).toMatchObject({ x: 100, y: 100 });
    expect(guides).toEqual([]);
  });
});

describe("a card that is resized", () => {
  const least = { x: 80, y: 40 };

  it("should move the dragged edges alone, and stay large enough", () => {
    const by = { x: 500, y: 13 };
    const snap = { others: [], reach: 6 };

    expect(
      resized(box(0, 0, 200, 100), { x: -1, y: 1 }, by, least, snap).box,
    ).toEqual(box(120, 0, 80, 120));
    expect(resized(box(0, 0, 200, 100), { x: 0, y: 1 }, by, least).box).toEqual(
      box(0, 0, 200, 113),
    );
  });
});
