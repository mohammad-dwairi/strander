import { describe, expect, it } from "vitest";
import { restWords } from "./trackerParts";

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
