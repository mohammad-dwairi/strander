import { describe, expect, it } from "vitest";
import type { Board } from "../../../../ipc/types/board";
import type { TicketSummary } from "../../../../ipc/types/ticket-summary";
import { workOf } from "../../../../records/tracker/work/work";
import {
  epicsOf,
  partsOfTracker,
  restWords,
  type TrackerView,
  viewIn,
  viewsOf,
  withView,
} from "../tracker-parts";

const shown = (length: number) => Array.from({ length }, () => ({})) as never;

describe("what a tracker has beside the tickets that are shown", () => {
  it.each([
    [{ shown: shown(0), more: 0, done: 0, count: 0 }, "Nothing is in it yet."],
    [{ shown: shown(0), more: 0, done: 4, count: 4 }, "All 4 are done."],
    [
      { shown: shown(5), more: 2, done: 1, count: 8 },
      "2 more to do, and 1 done",
    ],
    [{ shown: shown(3), more: 0, done: 0, count: 3 }, ""],
  ])("should be said in words", (parts, words) => {
    expect(restWords(parts)).toBe(words);
  });
});

const TRACKER = "strander://tracker/0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ec1";

it("should say of a chosen view what is left of it, and nothing when it is all there", () => {
  const parts = { shown: [], more: 0, done: 0, count: 0 };
  const some = [{}] as unknown as TicketSummary[];
  expect(restWords(parts, "bugs")).toBe("There is no open bug.");
  expect(restWords({ ...parts, shown: some, more: 3 }, "open")).toBe("3 more");
  expect(restWords({ ...parts, shown: some }, "open")).toBe("");
});

describe("what a link asks for of a tracker", () => {
  it.each([
    [TRACKER, undefined],
    [`${TRACKER}?show=open`, "open"],
    [`${TRACKER}?as=link&show=done#x`, "done"],
    [`${TRACKER}?show=toString`, undefined],
    [`${TRACKER}?show=`, undefined],
  ])("should be read from %s", (href, view) => {
    expect(viewIn(href)).toBe(view);
  });

  it("should be written without changing the rest of the address", () => {
    const open = withView(TRACKER, "open");
    expect(open).toBe(`${TRACKER}?show=open`);
    expect(withView(open, "bugs")).toBe(`${TRACKER}?show=bugs`);
    expect(withView(open)).toBe(TRACKER);
    expect(withView(`${TRACKER}?show=open&as=link#x`, "done")).toBe(
      `${TRACKER}?as=link&show=done#x`,
    );
  });
});

describe("a view of a tracker", () => {
  const ticket = (
    number: number,
    columnId: string,
    sprintId: string | null,
    kind = "story",
  ) => ({ id: `${number}`, number, kind, columnId, sprintId });
  const board = (usesSprints: boolean) =>
    ({
      tracker: {
        details: { usesSprints },
        columns: [
          { id: "to-do", meaning: "to-do" },
          { id: "doing", meaning: "doing" },
          { id: "done", meaning: "done" },
        ],
      },
      sprints: [
        { id: "now", state: "running" },
        { id: "old", state: "finished" },
      ],
      tickets: [
        ticket(1, "to-do", "now"),
        ticket(2, "doing", "now"),
        ticket(3, "done", "now"),
        ticket(4, "to-do", null, "bug"),
        ticket(5, "to-do", "old"),
        ticket(6, "done", null, "bug"),
        ticket(7, "doing", null, "epic"),
      ],
    }) as unknown as Board;
  const shown = (usesSprints: boolean, view?: TrackerView) =>
    partsOfTracker(workOf(board(usesSprints)), view).shown.map(
      ({ number }) => number,
    );

  it("should be of the sprint that runs, but for bugs and the backlog", () => {
    expect(shown(true)).toEqual([2, 1]);
    expect(shown(true, "open")).toEqual([2, 1]);
    expect(shown(true, "under-way")).toEqual([2]);
    expect(shown(true, "done")).toEqual([3]);
    expect(shown(true, "bugs")).toEqual([4]);
    expect(shown(true, "backlog")).toEqual([4, 5]);
  });

  it("should be of everything without sprints, where there is no backlog to choose", () => {
    expect(shown(false, "open")).toEqual([2, 1, 4, 5]);
    expect(shown(false, "done")).toEqual([3, 6]);
    expect(viewsOf(workOf(board(false)))).not.toContain("backlog");
    expect(viewsOf(workOf(board(true)))).toContain("backlog");
  });

  it("should have the epics with work in them, the ones that are done last", () => {
    const { tracker, sprints } = board(false);
    const of = (parentId: string, ...columns: string[]) =>
      columns.map((column, at) => ({
        ...ticket(Number(`${parentId}${at}`), column, null),
        parentId,
      }));
    const epic = (number: number) => ({
      ...ticket(number, "to-do", null, "epic"),
      title: `Epic ${number}`,
    });
    const work = (...tickets: object[]) =>
      workOf({ tracker, sprints, tickets } as unknown as Board);

    const all = epicsOf(
      work(
        epic(1),
        epic(2),
        epic(3),
        ...of("1", "done"),
        ...of("2", "done", "doing"),
      ),
    );
    expect(all.map(({ name, done, count }) => [name, done, count])).toEqual([
      ["Epic 2", 1, 2],
      ["Epic 1", 1, 1],
    ]);
    expect(epicsOf(work(epic(1), ticket(4, "done", null)))).toEqual([]);
    expect(viewsOf(work(epic(1)))).toContain("progress");
    expect(viewsOf(work())).not.toContain("progress");
  });
});
