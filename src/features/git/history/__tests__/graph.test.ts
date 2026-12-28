import { expect, it } from "vitest";
import type { Commit } from "../../../../ipc/types/commit";
import { graphOf, inOrder, MOST_LANES } from "../graph";

const commit = (id: string, ...parents: string[]): Commit => ({
  id,
  parents,
  author: "Ada",
  authoredAt: null,
  subject: id,
  labels: [],
});

it("should keep commits that follow each other in one line", () => {
  const rows = graphOf([commit("c", "b"), commit("b", "a"), commit("a")]);
  expect(rows).toEqual([
    { lane: 0, colour: 0, width: 1, lines: [{ to: 0, colour: 0 }] },
    {
      lane: 0,
      colour: 0,
      width: 1,
      lines: [
        { from: 0, colour: 0 },
        { to: 0, colour: 0 },
      ],
    },
    { lane: 0, colour: 0, width: 1, lines: [{ from: 0, colour: 0 }] },
  ]);
});

it("should lead a branch out at its merge and back where it began", () => {
  const rows = graphOf([
    commit("merge", "main", "side"),
    commit("main", "base"),
    commit("side", "base"),
    commit("base"),
    commit("alone"),
  ]);
  expect(rows.map(({ lane, colour }) => [lane, colour])).toEqual([
    [0, 0],
    [0, 0],
    [1, 1],
    [0, 0],
    [0, 0],
  ]);
  expect(rows[0]!.lines).toEqual([
    { to: 0, colour: 0 },
    { to: 1, colour: 1 },
  ]);
  expect(rows[1]!.lines).toContainEqual({ from: 1, to: 1, colour: 1 });
  expect(rows[3]!.lines).toEqual([
    { from: 0, colour: 0 },
    { from: 1, colour: 1 },
  ]);
  expect(rows[4]!.lines).toEqual([]);
});

it("should give branches that nothing has merged a lane each, and a free one again", () => {
  const rows = graphOf([
    commit("x", "base"),
    commit("y", "base"),
    commit("z", "base"),
    commit("base", "older"),
    commit("other"),
    commit("older"),
  ]);
  expect(rows.map(({ lane }) => lane)).toEqual([0, 1, 2, 0, 1, 0]);
  expect(rows.map(({ width }) => width)).toEqual([1, 2, 3, 3, 2, 1]);
});

it("should put what was made on a commit above it, and leave the rest as it is", () => {
  const given = [
    commit("x", "c"),
    commit("a", "root"),
    commit("c", "a"),
    commit("b", "a"),
    commit("alone"),
    commit("root"),
  ];
  const ids = inOrder(given).map(({ id }) => id);
  expect(ids).toEqual(["x", "c", "b", "a", "alone", "root"]);
  const long = Array.from({ length: 20_000 }, (_, at) =>
    commit(`${at}`, `${at - 1}`),
  );
  expect(inOrder(long).map(({ id }) => id)).toEqual(
    long.map(({ id }) => id).reverse(),
  );
});

it("should draw no line up to a commit that stands above", () => {
  const rows = graphOf([commit("parent"), commit("child", "parent")]);
  expect(rows[1]).toEqual({ lane: 0, colour: 0, width: 1, lines: [] });
});

it("should draw only so many lines, and take little time for many commits", () => {
  const heads = Array.from({ length: 300 }, (_, at) => commit(`h${at}`, "0"));
  const rest = Array.from({ length: 20_000 }, (_, at) =>
    commit(`${at}`, `${at + 1}`),
  );
  const start = performance.now();
  const rows = graphOf([...heads, ...rest]);
  expect(performance.now() - start).toBeLessThan(2000);
  expect(Math.max(...rows.map(({ width }) => width))).toBe(MOST_LANES);
  // One of them ends at the commit, and another one begins there.
  expect(Math.max(...rows.map(({ lines }) => lines.length))).toBe(
    MOST_LANES + 1,
  );
});
