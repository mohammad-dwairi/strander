import type { CanvasEdge } from "../../../ipc/types/canvas-edge";
import type { CanvasNode } from "../../../ipc/types/canvas-node";
import { isWithin } from "../geometry";
import { isGroup } from "../state";

/** The innermost group that each node lies in. */
export function parentsOf(nodes: readonly CanvasNode[]) {
  const groups = nodes
    .filter(isGroup)
    .toSorted((a, b) => a.width * a.height - b.width * b.height);
  return new Map(
    nodes.map((node) => [
      node.id,
      groups.find(
        (group) =>
          group !== node &&
          isWithin(node, group) &&
          // Two groups of the same box are not in each other.
          (!isGroup(node) ||
            node.width * node.height < group.width * group.height),
      )?.id,
    ]),
  );
}

/** Parts the nodes into those that lines or groups hold together. */
export function partsOf(
  nodes: readonly CanvasNode[],
  edges: readonly CanvasEdge[],
  parents: ReadonlyMap<string, string | undefined>,
) {
  const head = new Map(nodes.map(({ id }) => [id, id]));
  const find = (id: string): string => {
    let top = id;
    while (head.get(top) !== top) top = head.get(top)!;
    head.set(id, top);
    return top;
  };
  for (const { fromNode, toNode } of edges)
    head.set(find(fromNode), find(toNode));
  for (const [id, parent] of parents)
    if (parent) head.set(find(id), find(parent));
  const parts = new Map<string, CanvasNode[]>();
  for (const node of nodes) {
    const top = find(node.id);
    parts.set(top, [...(parts.get(top) ?? []), node]);
  }
  return parts;
}

/** About how many rows each line goes down, which is what makes a layout take long. */
function spansOf(
  nodes: readonly CanvasNode[],
  edges: readonly CanvasEdge[],
): ReadonlyMap<CanvasEdge, number> {
  const rows = new Map(nodes.map(({ id }) => [id, 0]));
  const waiting = new Map(nodes.map(({ id }) => [id, 0]));
  const out = new Map(nodes.map(({ id }) => [id, [] as string[]]));
  for (const { fromNode, toNode } of edges) {
    if (fromNode === toNode) continue;
    out.get(fromNode)!.push(toNode);
    waiting.set(toNode, waiting.get(toNode)! + 1);
  }
  while (waiting.size > 0) {
    // In a circle everybody waits, and the first of them goes on.
    let next = waiting.keys().next().value!;
    for (const [id, count] of waiting)
      if (count === 0) {
        next = id;
        break;
      }
    waiting.delete(next);
    for (const to of out.get(next)!) {
      const count = waiting.get(to);
      if (count === undefined) continue;
      waiting.set(to, count - 1);
      rows.set(to, Math.max(rows.get(to)!, rows.get(next)! + 1));
    }
  }
  return new Map(
    edges.map((edge) => [
      edge,
      Math.abs(rows.get(edge.toNode)! - rows.get(edge.fromNode)!),
    ]),
  );
}

/** The most rows that all lines of one part may cross. What people draw has some hundreds. */
const MOST_ROWS_CROSSED = 3_000;

/** The lines that the layout sees to, the short ones first, so that no text can hold the window. The others go straight. */
export function withinReason(
  nodes: readonly CanvasNode[],
  edges: readonly CanvasEdge[],
) {
  const spans = spansOf(nodes, edges);
  let left = MOST_ROWS_CROSSED;
  return new Set(
    edges
      .toSorted((a, b) => spans.get(a)! - spans.get(b)!)
      .filter((edge) => (left -= spans.get(edge)!) >= 0),
  );
}
