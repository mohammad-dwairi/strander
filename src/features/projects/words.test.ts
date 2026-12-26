import { describe, expect, it } from "vitest";
import source from "../../../src-tauri/src/commands/error.rs?raw";
import type { Measure } from "../../ipc/types/Measure";
import {
  errorWords,
  initialsOf,
  measureStory,
  measureWords,
  momentWords,
  progressOf,
  sentenceMoment,
} from "./words";

const measure = (
  start: number,
  current: number,
  target: number,
  unit: string | null = null,
): Measure => ({ start, current, target, unit });

describe("progressOf", () => {
  it.each([
    [measure(0, 4, 8), 0.5],
    [measure(940, 610, 400), 330 / 540],
    [measure(11, 6, 2), 5 / 9],
    [measure(10, 12, 0), 0],
    [measure(0, 12, 9), 1],
  ])("should give for %o the part %d", (given, part) => {
    expect(progressOf(given)).toBeCloseTo(part);
  });
});

it.each([
  [measure(0, 4, 9, "steps ready"), "4 of 9 steps ready", "4 of 9 steps ready"],
  [measure(940, 610, 400, "ms"), "610 ms", "610 ms, from 940"],
  [measure(11, 6, 2, "a night"), "6 a night", "6 a night, from 11"],
  [measure(0, 1500, 20000), "1,500 of 20,000", "1,500 of 20,000"],
  [measure(0, -1.5, -3), "-1.5", "-1.5, from 0"],
])("should tell %o as %s and %s", (given, words, story) => {
  expect(measureWords(given)).toBe(words);
  expect(measureStory(given)).toBe(story);
});

it.each([
  ["Checkout speed", "CS"],
  ["Rover", "RO"],
  ["  a “quoted” name", "AQ"],
  ["مشروع جديد", "مج"],
  ["🚀", "🚀"],
])("should mark %s with %s", (name, initials) => {
  expect(initialsOf(name)).toBe(initials);
});

it("should tell a moment by its time today and by its day before", () => {
  const now = new Date(2027, 0, 12, 18);
  const words = (...at: [number, number, number, number]) =>
    momentWords(new Date(...at).toISOString(), now);

  expect(words(2027, 0, 12, 9)).toBe("09:00");
  expect(words(2027, 0, 3, 9)).toBe("3 January");
  expect(words(2026, 11, 26, 9)).toBe("26 December 2026");
  expect(sentenceMoment(now.toISOString(), now)).toBe("today at 18:00");
  expect(sentenceMoment(new Date(2027, 0, 3).toISOString(), now)).toBe(
    "on 3 January",
  );
});

it("should have words of its own for every code that a person can act on", () => {
  const codes = [
    ...source.matchAll(/"(project\.[a-z-]+|arguments\.invalid)"/g),
  ];
  const other = errorWords({ kind: "internal", code: "other", message: "" });

  expect(codes.length).toBeGreaterThan(5);
  for (const [, code] of codes)
    expect(errorWords({ kind: "user", code, message: "" })).not.toBe(other);
  expect(
    errorWords({
      kind: "internal",
      code: "app.internal",
      message: "",
      details: { id: "42" },
    }),
  ).toContain("42");
});
