import { describe, expect, it } from "vitest";
import { numberIn, readChart, shown, ticksFor } from "../read-chart";

describe("a number in a cell", () => {
  it.each([
    ["1,200 ms", 1200],
    ["€ 4.50", 4.5],
    ["−3 %", -3],
    ["-0.5", -0.5],
    ["~ 12", 12],
    ["", undefined],
    ["none", undefined],
    ["about 3", undefined],
  ])("should be read as it is written: %s", (text, value) => {
    expect(numberIn(text)).toBe(value);
  });
});

describe("a table as a chart", () => {
  const head = ["Step", "Now, ms", "Before, ms"];

  it("should have a name for each row, and the unit from the head", () => {
    expect(
      readChart("bars", [head, ["Connect", "12", "180"], ["Book", "", "480"]]),
    ).toEqual({
      names: ["Connect", "Book"],
      series: [
        { name: "Now", unit: "ms", values: [12, undefined] },
        { name: "Before", unit: "ms", values: [180, 480] },
      ],
      written: [
        ["12", "180"],
        ["", "480"],
      ],
    });
  });

  it.each([
    ["bars without a row", "bars", [head]],
    ["bars of names alone", "bars", [["a"], ["b"]]],
    ["bars without a number", "bars", [head, ["a", "b", "c"]]],
    [
      "bars of nothing but 0",
      "bars",
      [
        ["a", "b"],
        ["c", "0"],
      ],
    ],
    [
      "bars below 0",
      "bars",
      [
        ["a", "b"],
        ["c", "-1"],
      ],
    ],
    [
      "more bars than there are colors",
      "bars",
      [
        ["", "a", "b", "c", "d", "e"],
        ["f", "1", "1", "1", "1", "1"],
      ],
    ],
    [
      "a line of one point",
      "line",
      [
        ["a", "b"],
        ["c", "1"],
      ],
    ],
    [
      "a key number that is none",
      "numbers",
      [
        ["", "Now"],
        ["a", "1"],
        ["b", ""],
      ],
    ],
  ] as const)("should stay a table: %s", (_, kind, rows) => {
    expect(readChart(kind, rows)).toBeUndefined();
  });

  it("should have round numbers at its side, with 0 among them", () => {
    expect(ticksFor([90, 1900])).toEqual([0, 500, 1000, 1500, 2000]);
    expect(ticksFor([0.1, 0.3])).toEqual([0, 0.1, 0.2, 0.3]);
    const below = ticksFor([-4, 6]);
    expect(below[0]).toBeLessThanOrEqual(-4);
    expect(below).toContain(0);
    expect(below.at(-1)).toBeGreaterThanOrEqual(6);
    expect(shown(12400.5)).toBe("12,400.5");
  });
});
