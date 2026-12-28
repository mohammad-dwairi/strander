import type { SelectionRange, Text } from "@codemirror/state";

/**
 * Lines that are not the same in two texts, by where they start and end in each. The end is behind the last line end, and
 * one further than the text where that line has none.
 */
export interface Change {
  readonly fromA: number;
  readonly toA: number;
  readonly fromB: number;
  readonly toB: number;
}

/**
 * The changes as `@codemirror/merge` found them, so that what is between two of them is the same in both texts. It ends one
 * a line too early on one side when a blank line stands around it.
 */
export function exactly(
  chunks: readonly Change[],
  before: Text,
  now: Text,
): readonly Change[] {
  return chunks.map((chunk, at) => {
    const next = chunks[at + 1];
    const { fromA, toA, fromB, toB } = chunk;
    const restA = (next?.fromA ?? before.length + 1) - toA;
    const restB = (next?.fromB ?? now.length + 1) - toB;
    if (restA === restB) return chunk;
    return restA > restB
      ? { fromA, toA: toA + restA - restB, fromB, toB }
      : { fromA, toA, fromB, toB: toB + restB - restA };
  });
}

/**
 * What puts the lines of one change back as they were before it. Every line counts with its line end, also the
 * last one of a text, which has none.
 */
export function rollbackOf(
  { fromA, toA, fromB, toB }: Change,
  before: Text,
  now: Text,
) {
  const lines =
    before.sliceString(fromA, Math.min(toA, before.length)) +
    (toA > before.length && toA > fromA ? "\n" : "");
  if (toB <= now.length) return { from: fromB, to: toB, insert: lines };
  // The end of the text is in it, so the line end goes from its start, or from the line before it.
  return lines
    ? {
        from: Math.min(fromB, now.length),
        to: now.length,
        insert: (fromB > now.length ? "\n" : "") + lines.slice(0, -1),
      }
    : { from: Math.max(0, fromB - 1), to: now.length, insert: "" };
}

/** The changes that have a line of what is selected on one side, or of the cursor. */
export function changesAt(
  chunks: readonly Change[],
  side: "a" | "b",
  doc: Text,
  ranges: readonly SelectionRange[],
) {
  return chunks.filter((chunk) => {
    const [from, to] =
      side === "a" ? [chunk.fromA, chunk.toA] : [chunk.fromB, chunk.toB];
    return ranges.some((range) => {
      const first = doc.lineAt(range.from).from;
      const last = doc.lineAt(range.to).from;
      // Where nothing is left, the change is above the line that starts there.
      return from === to
        ? first <= from && from <= last
        : first < to && from <= last;
    });
  });
}

/** The line of the text before that stands at `position` now, from 1, or nothing for one that was changed since. */
export function lineBefore(
  chunks: readonly Change[],
  before: Text,
  position: number,
) {
  let moved = 0;
  for (const { fromB, toB, toA } of chunks) {
    if (fromB > position) break;
    if (position < toB) return undefined;
    moved = toA - toB;
  }
  const at = position + moved;
  return at <= before.length ? before.lineAt(at).number : undefined;
}
