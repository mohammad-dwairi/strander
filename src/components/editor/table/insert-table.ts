import type { Command } from "prosemirror-state";
import { dayOfClock, isoDay } from "../../phases";
import { marks, nodes, schema } from "../schema";
import { putIn, tableOf } from "./cells";

const samples = {
  table: [
    ["", ""],
    ["", ""],
    ["", ""],
  ],
  comparison: [
    ["", "**First option", "Second option"],
    ["", "", ""],
    ["", "", ""],
  ],
  bars: [
    ["Name", "Number"],
    ["First", "3"],
    ["Second", "5"],
    ["Third", "4"],
  ],
  numbers: [
    ["", "Now", "Before"],
    ["Name", "5", "3"],
    ["Name", "4", "6"],
  ],
} as const;

/** Two phases of two weeks each from today on, and one that both are in the way of. */
function samplePhases() {
  const today = dayOfClock(new Date());
  const phase = (name: string, from: number, to: number) => [
    name,
    isoDay(today + from),
    isoDay(today + to),
    "",
  ];
  return [
    ["Phase", "From", "To", "Work"],
    phase("First", 0, 13),
    phase("Second", 14, 27),
    phase("Third", 28, 34),
  ];
}

/** Puts a table in the place of an empty line, or after a block with words, with the cursor in its first cell. */
export const insertTable =
  (kind: keyof typeof samples | "phases"): Command =>
  (state, dispatch) => {
    const { $from } = state.selection;
    if ($from.depth === 0) return false;
    const top = $from.node(1);
    const isEmpty = top.type === nodes.paragraph && top.content.size === 0;
    const start = isEmpty ? $from.before(1) : $from.after(1);
    const end = $from.after(1);
    const sample = kind === "phases" ? samplePhases() : samples[kind];
    const rows = sample.map((row) =>
      row.map((words) => {
        const [, sign, text] = /^(\**)(.*)$/.exec(words)!;
        const on = sign ? [marks.strong.create()] : [];
        return nodes.table_cell.create(
          null,
          text ? schema.text(text, on) : null,
        );
      }),
    );
    const table = tableOf(rows, kind === "table" ? null : kind);
    const { tr } = state;
    const isLast = end === state.doc.content.size;
    tr.replaceWith(start, end, [
      table,
      ...(isLast ? [nodes.paragraph.create()] : []),
    ]);
    // Where the first word goes that only the person knows.
    const first = kind === "table" || kind === "bars" ? [0, 0] : [1, 0];
    putIn(tr, table, start, first[0], first[1]);
    dispatch?.(tr.scrollIntoView());
    return true;
  };
