import type { Node } from "prosemirror-model";
import type { EditorState, Transaction } from "prosemirror-state";
import type { Opened, Origin } from "../text";

const ELSEWHERE = "elsewhere";

/** Whether a change was made elsewhere, so that nobody has to be told of it. */
export const isFromElsewhere = (tr: Transaction) =>
  tr.getMeta(ELSEWHERE) === true;

/** Changes the letters in which two texts differ, and says whether they are the same then. */
function changeWithin(tr: Transaction, doc: Node) {
  const start = doc.content.findDiffStart(tr.doc.content);
  const end = doc.content.findDiffEnd(tr.doc.content);
  if (start === null || !end) return true;
  // A letter that is there twice can count for both ends.
  const twice = Math.max(0, start - Math.min(end.a, end.b));
  try {
    tr.replace(start, end.b + twice, doc.slice(start, end.a + twice));
  } catch {
    return false;
  }
  return tr.doc.eq(doc);
}

/** Changes the blocks at the top in which two texts differ. */
function changeBlocks(tr: Transaction, doc: Node) {
  const now = tr.doc.children;
  const next = doc.children;
  const most = Math.min(now.length, next.length);
  let start = 0;
  while (start < most && now[start].eq(next[start])) start++;
  let end = 0;
  while (end < most - start && now.at(-1 - end)!.eq(next.at(-1 - end)!)) end++;
  const sizeOf = (nodes: readonly Node[]) =>
    nodes.reduce((size, { nodeSize }) => size + nodeSize, 0);
  tr.replaceWith(
    sizeOf(now.slice(0, start)),
    sizeOf(now.slice(0, now.length - end)),
    next.slice(start, next.length - end),
  );
}

/**
 * Leads from what an editor shows to a text that was written elsewhere. Only what differs is changed, so that the cursor
 * and the place on the page stay. It is no step of the person, who undoes only what they wrote in this editor.
 */
export function changeTo(state: EditorState, doc: Node): Transaction {
  let { tr } = state;
  if (!changeWithin(tr, doc)) {
    tr = state.tr;
    changeBlocks(tr, doc);
  }
  return tr.setMeta(ELSEWHERE, true).setMeta("addToHistory", false);
}

/** Where the blocks came from, by the blocks that the editor has in the place of the ones that were read. */
export function originsIn(
  doc: Node,
  { doc: read, origins }: Opened,
): ReadonlyMap<Node, Origin> {
  const own = new Map(read.children.map((node, at) => [node, doc.child(at)]));
  return new Map(
    [...origins].map(([node, origin]) => [
      own.get(node) ?? node,
      { ...origin, next: origin.next && own.get(origin.next) },
    ]),
  );
}
