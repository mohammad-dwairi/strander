import { memo } from "react";
import type { CanvasEdge } from "../../../ipc/types/canvas-edge";
import {
  type Box,
  curveBetween,
  endsOf,
  type Shift,
} from "../../../records/canvas";
import styles from "../board/board.module.css";
import { Curve } from "./curve";

export interface LineProps {
  readonly edge: CanvasEdge;
  readonly from: Box;
  readonly to: Box;
  readonly shift?: Shift;
  /** What it joins, for assistive technology. */
  readonly name: string;
  readonly isSelected: boolean;
}

/** Where the middle of a line is, which has its label. */
export function middleOfLine({
  edge,
  from,
  to,
  shift,
}: Pick<LineProps, "edge" | "from" | "to" | "shift">) {
  const ends = endsOf(edge, from, to, shift);
  return curveBetween(ends.from, ends.to, edge.bends).middle;
}

/** Whether a line is drawn as before. Its shift is reckoned anew each time, and seldom another one. */
const isSameLine = (one: LineProps, other: LineProps) =>
  one.edge === other.edge &&
  one.from === other.from &&
  one.to === other.to &&
  one.shift?.from === other.shift?.from &&
  one.shift?.to === other.shift?.to &&
  one.name === other.name &&
  one.isSelected === other.isSelected;

/** A line between two nodes. Its ends can be dragged to another node. */
export const Line = memo(function Line({
  edge,
  from,
  to,
  shift,
  name,
  isSelected,
}: LineProps) {
  const ends = endsOf(edge, from, to, shift);
  const { path } = curveBetween(ends.from, ends.to, edge.bends);
  return (
    <g
      role="group"
      aria-label={name}
      tabIndex={0}
      data-part={edge.id}
      data-line
      data-colour={edge.colour ?? undefined}
      data-selected={isSelected || undefined}
      className={styles.line}
    >
      <path className={styles.reach} d={path} />
      <Curve {...ends} bends={edge.bends} style={edge.style} />
      {(["from", "to"] as const).map((end) => (
        <circle
          key={end}
          data-end={end}
          className={styles.end}
          cx={ends[end].point.x}
          cy={ends[end].point.y}
        />
      ))}
    </g>
  );
}, isSameLine);
