import { Chunk } from "@codemirror/merge";
import { ChangeSet, EditorSelection, Text } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import {
  type Change,
  changesAt,
  exactly,
  lineBefore,
  rollbackOf,
} from "../rollback";

const text = (text: string) => Text.of(text.split("\n"));

const change = (before: Text, now: Text, chunks: readonly Change[]) =>
  ChangeSet.of(
    chunks.map((chunk) => rollbackOf(chunk, before, now)),
    now.length,
  )
    .apply(now)
    .toString();

const between = (before: Text, now: Text) =>
  exactly(Chunk.build(before, now), before, now);

/** Some lines at random, always the same ones for a seed. */
function linesFrom(seed: number) {
  let state = seed;
  const next = (below: number) => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return Math.floor((state / 2147483648) * below);
  };
  return Array.from({ length: next(8) }, () => "abc"[next(4)] ?? "").join("\n");
}

describe("the rollback of a change", () => {
  it.each([
    ["a\nb\nc", "a\nx\nc"],
    ["a\nb\nc\n", "a\nc\n"],
    ["a\nc\n", "a\nb\nc\n"],
    ["a", "a\nb"],
    ["a\nb", "a"],
    ["a\nb\n", "a\n"],
    ["a\n", "a"],
    ["", "a\nb\n"],
    ["a\nb\n", ""],
    // The library ends this one a line too early.
    ["\nc\nc\n\nb", "\nb"],
  ])("should give %j back out of %j", (before, now) => {
    const [a, b] = [text(before), text(now)];
    expect(change(a, b, between(a, b))).toBe(before);
  });

  it("should give any text back, with all changes at once or one after another", () => {
    for (let seed = 1; seed <= 2000; seed++) {
      const before = text(linesFrom(seed));
      let now = text(linesFrom(seed + 5000));
      expect(change(before, now, between(before, now)), `${seed}`).toBe(
        before.toString(),
      );
      for (let times = 0; times < 20; times++) {
        const [last] = between(before, now).slice(-1);
        if (!last) break;
        now = text(change(before, now, [last]));
      }
      expect(now.toString(), `${seed}`).toBe(before.toString());
    }
  });

  it("should leave every other change as it is", () => {
    const [before, now] = [text("a\nb\nc\nd\ne\nf"), text("a\nB\nc\nd\nE\nf")];
    const chunks = between(before, now);
    expect(chunks).toHaveLength(2);
    expect(change(before, now, [chunks[0]!])).toBe("a\nb\nc\nd\nE\nf");
  });
});

describe("the changes at a selection", () => {
  const before = text("a\nb\nc\nd\ne\nf\ng\nh");
  const now = text("a\nB\nc\nd\nf\ng\nh\ni");
  const chunks = between(before, now);
  const at = (from: number, to = from) =>
    changesAt(chunks, "b", now, [EditorSelection.range(from, to)]).map((one) =>
      chunks.indexOf(one),
    );

  it("should be those of the lines that it touches, or of the line of the cursor", () => {
    expect(chunks).toHaveLength(3);
    expect(at(0)).toEqual([]);
    expect(at(3)).toEqual([0]);
    // Above it a line is gone.
    expect(at(8)).toEqual([1]);
    expect(at(2, 8)).toEqual([0, 1]);
    expect(at(now.length)).toEqual([2]);
  });
});

describe("the line that one was before", () => {
  it("should be found behind other changes, and be none for a new line", () => {
    const before = text("a\nb\nc\nd\ne\nf\ng");
    const now = text("a\nx\ny\nb\nc\nd\nF\ng");
    const chunks = between(before, now);
    const lines = Array.from({ length: now.lines }, (_, at) =>
      lineBefore(chunks, before, now.line(at + 1).from),
    );
    expect(lines).toEqual([1, undefined, undefined, 2, 3, 4, undefined, 7]);
  });
});
