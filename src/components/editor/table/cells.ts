import type { Attrs, Node, ResolvedPos } from "prosemirror-model";
import {
  type EditorState,
  TextSelection,
  type Transaction,
} from "prosemirror-state";
import { recordAt } from "../../links";
import type { TableLook, TableWords } from "../../markdown";
import { nodes, schema } from "../schema";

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
export function placeOf(table: Node, at: number, row: number, column: number) {
  let place = at + 1;
  for (let above = 0; above < row; above += 1)
    place += table.child(above).nodeSize;
  place += 1;
  for (let left = 0; left < column; left += 1)
    place += table.child(row).child(left).nodeSize;
  return place;
}

type Cells = readonly (readonly Node[])[];

export const cell = (attrs?: Attrs | null, words = "") =>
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
export function change(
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

export function putIn(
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

export const inCell =
  (command: (state: EditorState, place: CellPlace) => Transaction | false) =>
  (state: EditorState, dispatch?: (tr: Transaction) => void) => {
    const place = cellAt(state.selection.$head);
    if (!place) return false;
    const tr = command(state, place);
    if (tr) dispatch?.(tr);
    // Nothing else that the key does would fit into a cell.
    return true;
  };
