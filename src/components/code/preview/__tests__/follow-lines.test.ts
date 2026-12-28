import { describe, expect, it } from "vitest";
import { followLines, linesOf } from "../follow-lines";

const text = (...lines: string[]) => lines.join("\n");

const before = text("a", "b", "c", "d", "e");

/** The lines as a diff writes them. */
const follow = (now: string, from = 2, to = 3) => {
  const found = followLines(before, now, { from, to });
  return (
    found && {
      now: found.now && [found.now.from, found.now.to],
      isChanged: found.isChanged,
      lines: found.lines.map(
        ({ text, number, change }) =>
          `${change === "added" ? "+" : change ? "-" : ""}${text}${number ?? ""}`,
      ),
    }
  );
};

describe("lines that are followed", () => {
  it.each([
    ["the text is the same", before, [2, 3], false, ["b2", "c3"]],
    [
      "something was put above them",
      text("x", "y", "a", "b", "c", "d", "e"),
      [4, 5],
      false,
      ["b4", "c5"],
    ],
    [
      "something was put right above and below them",
      text("a", "x", "b", "c", "y", "d", "e"),
      [3, 4],
      false,
      ["b3", "c4"],
    ],
    [
      "what is above them is gone",
      text("b", "c", "d", "e"),
      [1, 2],
      false,
      ["b1", "c2"],
    ],
    [
      "the lines end in another way",
      "a\r\nb\r\nc\r\nd\r\ne",
      [2, 3],
      false,
      ["b2", "c3"],
    ],
    [
      "one is another one",
      text("a", "b", "C", "d", "e"),
      [2, 3],
      true,
      ["b2", "-c", "+C3"],
    ],
    [
      "one was put between them",
      text("a", "b", "x", "c", "d", "e"),
      [2, 4],
      true,
      ["b2", "+x3", "c4"],
    ],
    ["one is gone", text("a", "c", "d", "e"), [2, 2], true, ["-b", "c2"]],
    ["all are gone", text("a", "d", "e"), undefined, true, ["-b", "-c"]],
  ])("should be found when %s", (_, now, range, isChanged, lines) => {
    expect(follow(now)).toEqual({ now: range, isChanged, lines });
  });

  it("should be found at both ends of a text", () => {
    expect(follow(text("a", "b", "c", "d", "E"), 5, 9)).toEqual({
      now: [5, 5],
      isChanged: true,
      lines: ["-e", "+E5"],
    });
    expect(follow(text("b", "c", "d", "e"), 1, 1)!.now).toBeUndefined();
    expect(follow("", 1, 5)!.isChanged).toBe(true);
    expect(follow(before, 6, 7)).toBeUndefined();
  });

  it("should be right for texts at random", () => {
    let seed = 7;
    const next = (of: number) =>
      (seed = (seed * 1103515245 + 12345) % 2 ** 31) % of;
    const lines = (count: number) =>
      Array.from({ length: count }, () => "abcde "[next(6)].trim());
    for (let run = 0; run < 2000; run += 1) {
      const old = lines(1 + next(9));
      const now = [...old];
      for (let change = next(3); change > 0; change -= 1)
        now.splice(next(now.length + 1), next(3), ...lines(next(3)));
      const from = 1 + next(old.length);
      const to = from + next(3);
      const found = followLines(old.join("\n"), now.join("\n"), { from, to })!;
      const wanted = old.slice(from - 1, to);
      const kept = (without: string) =>
        found.lines
          .filter(({ change }) => change !== without)
          .map(({ text }) => text);
      // Both states can be read out of the lines, and the numbers are those of the text.
      expect(kept("added")).toEqual(wanted);
      for (const { text, number } of found.lines)
        if (number) expect(now[number - 1] ?? "").toBe(text);
      if (found.now)
        expect(kept("removed")).toEqual(
          linesOf(now.join("\n"), found.now).map(({ text }) => text),
        );
      expect(found.isChanged).toBe(
        kept("added").join("\n") !== kept("removed").join("\n") || !found.now,
      );
    }
  });
});
