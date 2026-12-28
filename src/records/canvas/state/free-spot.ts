import type { CanvasNode } from "../../../ipc/types/canvas-node";
import {
  type Box,
  doTouch,
  GRID,
  isWithin,
  type Point,
  toGrid,
} from "../geometry";
import { isGroup } from "./new-node";

/** A free spot for a node near a point: another node that was added there before is never covered whole. */
export function freeSpot(nodes: readonly CanvasNode[], { x, y }: Point): Point {
  let spot = { x, y };
  while (nodes.some((node) => node.x === spot.x && node.y === spot.y))
    spot = { x: spot.x + 2 * GRID, y: spot.y + 2 * GRID };
  return spot;
}

/**
 * Where a box covers nothing, as near to the middle of what is in sight as it can be. Where all of that is taken, it is
 * the middle. `lines` are boxes that it keeps off too.
 */
export function openSpot(
  nodes: readonly CanvasNode[],
  { width, height }: { readonly width: number; readonly height: number },
  seen: Box,
  lines: readonly Box[] = [],
): Point {
  const middle = {
    x: seen.x + (seen.width - width) / 2,
    y: seen.y + (seen.height - height) / 2,
  };
  const isOpen = ({ x, y }: Point) => {
    // The name above an item needs room too.
    const box = {
      x: x - GRID,
      y: y - 2 * GRID,
      width: width + 2 * GRID,
      height: height + 4 * GRID,
    };
    return (
      nodes.every(
        (node) => !doTouch(box, node) || (isGroup(node) && isWithin(box, node)),
      ) && !lines.some((line) => doTouch(box, line))
    );
  };
  const step = Math.max(2 * GRID, Math.max(seen.width, seen.height) / 40);
  let best: { readonly spot: Point; readonly far: number } | undefined;
  for (let x = seen.x + GRID; x + width < seen.x + seen.width; x += step)
    for (
      let y = seen.y + 2 * GRID;
      y + height < seen.y + seen.height;
      y += step
    ) {
      const spot = { x: toGrid(x), y: toGrid(y) };
      const far = Math.hypot(spot.x - middle.x, spot.y - middle.y);
      if ((!best || far < best.far) && isOpen(spot)) best = { spot, far };
    }
  const spot = { x: toGrid(middle.x), y: toGrid(middle.y) };
  return isOpen(spot) ? spot : (best?.spot ?? freeSpot(nodes, spot));
}
