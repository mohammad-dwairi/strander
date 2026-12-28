import {
  type Attrs,
  Fragment,
  type Node,
  type ResolvedPos,
} from "prosemirror-model";
import {
  type Command,
  type EditorState,
  Plugin,
  TextSelection,
  type Transaction,
} from "prosemirror-state";
import type { TableWords } from "../markdown/drawTable";
import { recordAt } from "../markdown/recordLinks";
import type { TableLook } from "../markdown/tableLooks";
import { dayOfClock, isoDay } from "../phases/readPhases";
import { marks, nodes, schema } from "./schema";

/** A cell of a table, with where all of it is. */
export interface CellPlace {
  readonly table: Node;
  /** Where the table starts. */
  readonly at: number;
  readonly row: number;
  readonly column: number;
}

/** The cell that a place in the text is in. */
export function cellAt($at: ResolvedPos): CellPlace | undefined {
  if ($at.parent.type !== nodes.table_cell) return undefined;
  const depth = $at.depth - 2;
  return {
    table: $at.node(depth),
    at: $at.before(depth),
    row: $at.index(depth),
    column: $at.index(depth + 1),
  };
}

export const rowsOf = (table: Node) =>
  table.children.map((row) => row.children);

/** What the cells say, for what is drawn of them. */
export const wordsOf = (table: Node): TableWords => ({
  rows: rowsOf(table).map((row) => row.map(({ textContent }) => textContent)),
  hrefs: rowsOf(table)
    .slice(1)
    .map((row) =>
      row
        .flatMap((cell) => cell.children)
        .flatMap(({ marks }) => marks)
        .map(({ attrs }) => attrs.href as string | undefined)
        .find(recordAt),
    ),
});

/** Where a cell of a table starts. */
function placeOf(table: Node, at: number, row: number, column: number) {
  let place = at + 1;
  for (let above = 0; above < row; above += 1)
    place += table.child(above).nodeSize;
  place += 1;
  for (let left = 0; left < column; left += 1)
    place += table.child(row).child(left).nodeSize;
  return place;
}

type Cells = readonly (readonly Node[])[];

const cell = (attrs?: Attrs | null, words = "") =>
  nodes.table_cell.create(attrs, words ? schema.text(words) : null);

/** A table whose rows are all as wide as the widest, with the names in the first one. */
export function tableOf(rows: Cells, look: TableLook | null = null) {
  const width = Math.max(1, ...rows.map(({ length }) => length));
  return nodes.table.create(
    { look },
    rows.map((row, at) =>
      nodes.table_row.create(
        null,
        Array.from({ length: width }, (_, column) => {
          const attrs = {
            isHead: at === 0,
            align: (rows[0][column]?.attrs.align as unknown) ?? null,
          };
          const own = row[column];
          return own
            ? nodes.table_cell.create(attrs, own.content)
            : cell(attrs);
        }),
      ),
    ),
  );
}

/** Puts other cells into a table, and the cursor at the end of one of them. */
function change(
  tr: Transaction,
  { table, at }: CellPlace,
  rows: Cells,
  row: number,
  column: number,
) {
  const next = tableOf(rows, table.attrs.look as TableLook | null);
  tr.replaceWith(at, at + table.nodeSize, next);
  return putIn(tr, next, at, row, column);
}

function putIn(
  tr: Transaction,
  table: Node,
  at: number,
  row: number,
  column: number,
) {
  const start = placeOf(table, at, row, column);
  const end = start + 1 + table.child(row).child(column).content.size;
  return tr.setSelection(TextSelection.create(tr.doc, end)).scrollIntoView();
}

const inCell =
  (command: (state: EditorState, place: CellPlace) => Transaction | false) =>
  (state: EditorState, dispatch?: (tr: Transaction) => void) => {
    const place = cellAt(state.selection.$head);
    if (!place) return false;
    const tr = command(state, place);
    if (tr) dispatch?.(tr);
    // Nothing else that the key does would fit into a cell.
    return true;
  };

/** Adds a row before or after the one that the cursor is in. The names stay the first one. */
export const addRow = (by: 0 | 1): Command =>
  inCell(({ tr }, place) => {
    const at = Math.max(1, place.row + by);
    const rows = rowsOf(place.table);
    return change(tr, place, rows.toSpliced(at, 0, []), at, place.column);
  });

export const addColumn = (by: 0 | 1): Command =>
  inCell(({ tr }, place) => {
    const at = place.column + by;
    const rows = rowsOf(place.table).map((row) => row.toSpliced(at, 0, cell()));
    return change(tr, place, rows, place.row, at);
  });

export const removeRow: Command = inCell(({ tr }, place) => {
  const rows = rowsOf(place.table).toSpliced(place.row, 1);
  const { row, column } = place;
  return change(tr, place, rows, Math.min(row, rows.length - 1), column);
});

export const removeColumn: Command = inCell(({ tr }, place) => {
  const { row, column } = place;
  const rows = rowsOf(place.table).map((cells) => cells.toSpliced(column, 1));
  return change(tr, place, rows, row, Math.min(column, rows[0].length - 1));
});

/** Moves the row or the column of the cursor by one. */
export const moveRow = (by: -1 | 1): Command =>
  inCell(({ tr }, place) => {
    const rows = rowsOf(place.table);
    const to = place.row + by;
    if (place.row === 0 || to < 1 || to >= rows.length) return false;
    const moved = rows
      .toSpliced(place.row, 1)
      .toSpliced(to, 0, rows[place.row]);
    return change(tr, place, moved, to, place.column);
  });

export const moveColumn = (by: -1 | 1): Command =>
  inCell(({ tr }, place) => {
    const { column } = place;
    const to = column + by;
    if (to < 0 || to >= place.table.child(0).childCount) return false;
    const rows = rowsOf(place.table).map((row) =>
      row.toSpliced(column, 1).toSpliced(to, 0, row[column]),
    );
    return change(tr, place, rows, place.row, to);
  });

const isBold = (cell: Node) =>
  cell.content.size > 0 &&
  cell.children.every(({ marks: on }) => marks.strong.isInSet(on));

/** Which option of a comparison is chosen, or -1. */
export const chosenIn = (table: Node) =>
  table.child(0).children.findIndex(isBold);

/** Says that the option of the cursor's column is the chosen one, or none if it was. */
export const chooseColumn: Command = inCell(({ tr }, place) => {
  const chosen = chosenIn(place.table);
  const [head, ...rows] = rowsOf(place.table);
  const bold = marks.strong.create();
  const names = head.map((name, column) => {
    const isNew = column === place.column && column !== chosen;
    if (!isNew && !isBold(name)) return name;
    return name.copy(
      Fragment.from(
        name.children.map((words) =>
          words.mark(
            isNew
              ? bold.addToSet(words.marks)
              : bold.removeFromSet(words.marks),
          ),
        ),
      ),
    );
  });
  return change(tr, place, [names, ...rows], place.row, place.column);
});

/** Shows the table at a place as something else. Its words stay as they are. */
export const showTableAs =
  (at: number, look: TableLook | null): Command =>
  (state, dispatch) => {
    if (state.doc.nodeAt(at)?.type !== nodes.table) return false;
    dispatch?.(state.tr.setNodeAttribute(at, "look", look));
    return true;
  };

/** To the next cell, or to the one before. Behind the last one a row is added. */
export const nextCell = (by: -1 | 1): Command =>
  inCell(({ tr }, place) => {
    const { table, at, row, column } = place;
    const width = table.child(0).childCount;
    const to = row * width + column + by;
    if (to < 0) return false;
    const [nextRow, nextColumn] = [Math.floor(to / width), to % width];
    return nextRow < table.childCount
      ? putIn(tr, table, at, nextRow, nextColumn)
      : change(tr, place, [...rowsOf(table), []], nextRow, 0);
  });

/** Return goes to the cell below. From the last row it adds one, and from an empty one there it leaves the table. */
export const cellBelow: Command = inCell(({ tr }, place) => {
  const { table, at, row, column } = place;
  if (row + 1 < table.childCount) return putIn(tr, table, at, row + 1, column);
  const isEmpty = row > 1 && table.child(row).textContent === "";
  if (!isEmpty)
    return change(tr, place, [...rowsOf(table), []], row + 1, column);
  const next = tableOf(
    rowsOf(table).slice(0, -1),
    table.attrs.look as TableLook | null,
  );
  tr.replaceWith(at, at + table.nodeSize, [next, nodes.paragraph.create()]);
  return tr
    .setSelection(TextSelection.create(tr.doc, at + next.nodeSize + 1))
    .scrollIntoView();
});

/** Empties the cells that a selection goes through, which stay: a table has the same cells in each row. */
export function clearCells(state: EditorState): Transaction | undefined {
  const { $from, $to, from, to } = state.selection;
  const [first, last] = [cellAt($from), cellAt($to)];
  if (!first || !last || first.at !== last.at || $from.sameParent($to))
    return undefined;
  const { tr } = state;
  const [left, right] = [first.column, last.column].toSorted((a, b) => a - b);
  // From the end, so that what comes before stays where it is.
  for (let row = last.row; row >= first.row; row -= 1)
    for (let column = right; column >= left; column -= 1) {
      const start = placeOf(first.table, first.at, row, column) + 1;
      const { size } = first.table.child(row).child(column).content;
      if (size > 0) tr.delete(start, start + size);
    }
  const start = placeOf(first.table, first.at, first.row, left) + 1;
  tr.setSelection(TextSelection.create(tr.doc, start));
  return from < to ? tr : undefined;
}

export const clearSelectedCells: Command = (state, dispatch) => {
  const tr = clearCells(state);
  if (!tr) return false;
  dispatch?.(tr);
  return true;
};

/** The rows of a text that a spreadsheet or a table gives to the clipboard, with a tab between two cells. */
export function gridIn(text: string): readonly string[][] | undefined {
  const rows = text
    .replace(/\n$/, "")
    .split("\n")
    .map((line) => line.split("\t").map((words) => words.trim()));
  const [{ length }] = rows;
  // Lines that begin with a tab are code.
  const isGrid =
    length > 1 &&
    rows.every((row) => row.length === length) &&
    (rows.length > 1 ? rows.some(([first]) => first) : rows[0].every(Boolean));
  return isGrid ? rows : undefined;
}

/** Puts pasted cells into the table that the cursor is in, from its cell on, or makes a table of them on an empty line. */
export function pasteGrid(
  state: EditorState,
  grid: readonly (readonly string[])[],
): Transaction | undefined {
  const { $head } = state.selection;
  const place = cellAt($head);
  if (!place) {
    const isFree =
      $head.depth === 1 &&
      $head.parent.type === nodes.paragraph &&
      $head.parent.content.size === 0;
    if (!isFree || grid.length < 2) return undefined;
    const table = tableOf(
      grid.map((row) => row.map((word) => cell(null, word))),
    );
    const { tr } = state;
    const at = $head.before();
    tr.replaceWith(at, $head.after(), table);
    return putIn(tr, table, at, 0, 0);
  }
  const rows = rowsOf(place.table).map((row) => [...row]);
  grid.forEach((words, down) => {
    const row = (rows[place.row + down] ??= []);
    words.forEach((word, right) => {
      const column = place.column + right;
      while (row.length < column) row.push(cell());
      row[column] = cell(null, word);
    });
  });
  return change(state.tr, place, rows, place.row, place.column);
}

const isWhole = (table: Node) => {
  const width = table.child(0).childCount;
  return table.children.every(
    (row, at) =>
      row.childCount === width &&
      row.children.every(({ attrs }) => attrs.isHead === (at === 0)),
  );
};

/** Keeps every table one of rows of the same width, whatever was cut out of it. */
export const wholeTables = new Plugin({
  appendTransaction(changes, _, { doc, tr }) {
    if (!changes.some(({ docChanged }) => docChanged)) return null;
    const broken: { node: Node; at: number }[] = [];
    doc.descendants((node, at) => {
      if (node.type === nodes.table && !isWhole(node))
        broken.push({ node, at });
      return !node.isTextblock;
    });
    if (broken.length === 0) return null;
    for (const { node, at } of broken.toReversed()) {
      const look = node.attrs.look as TableLook | null;
      tr.replaceWith(at, at + node.nodeSize, tableOf(rowsOf(node), look));
    }
    return tr;
  },
});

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
