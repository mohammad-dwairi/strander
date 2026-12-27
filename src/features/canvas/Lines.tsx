import { memo } from "react";
import { WritingField } from "../../components/WritingField";
import type { CanvasEdge } from "../../ipc/types/CanvasEdge";
import type { Side } from "../../ipc/types/Side";
import styles from "./Board.module.css";
import {
  type Box,
  curveBetween,
  headAt,
  type Point,
  pointOn,
} from "./geometry";

export interface LineEndAt {
  readonly point: Point;
  readonly side: Side;
  readonly hasHead: boolean;
}

/** A line with its arrows, without anything to press. */
export function Curve({
  from,
  to,
}: {
  readonly from: LineEndAt;
  readonly to: LineEndAt;
}) {
  const { path } = curveBetween(from.point, from.side, to.point, to.side, {
    from: from.hasHead,
    to: to.hasHead,
  });
  return (
    <>
      <path className={styles.stroke} d={path} />
      {[from, to].map(
        ({ point, side, hasHead }, end) =>
          hasHead && (
            <path key={end} className={styles.head} d={headAt(point, side)} />
          ),
      )}
    </>
  );
}

export interface LineProps {
  readonly edge: CanvasEdge;
  readonly from: Box;
  readonly to: Box;
  /** What it joins, for assistive technology. */
  readonly name: string;
  readonly isSelected: boolean;
}

const curveOf = ({ edge, from, to }: Pick<LineProps, "edge" | "from" | "to">) =>
  curveBetween(
    pointOn(from, edge.fromSide),
    edge.fromSide,
    pointOn(to, edge.toSide),
    edge.toSide,
    { from: edge.fromEnd === "arrow", to: edge.toEnd === "arrow" },
  );

/** Where the middle of a line is, which has its label. */
export const middleOfLine = (line: Pick<LineProps, "edge" | "from" | "to">) =>
  curveOf(line).middle;

/** A line between two nodes. Its ends can be dragged to another node. */
export const Line = memo(function Line({
  edge,
  from,
  to,
  name,
  isSelected,
}: LineProps) {
  const ends = {
    from: {
      point: pointOn(from, edge.fromSide),
      side: edge.fromSide,
      hasHead: edge.fromEnd === "arrow",
    },
    to: {
      point: pointOn(to, edge.toSide),
      side: edge.toSide,
      hasHead: edge.toEnd === "arrow",
    },
  };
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
      <path className={styles.reach} d={curveOf({ edge, from, to }).path} />
      <Curve {...ends} />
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
});

export interface LineLabelProps {
  readonly edge: CanvasEdge;
  readonly at: Point;
  readonly isEditing: boolean;
  readonly onChange: (label: string) => void;
}

/** What a line says, on its middle. */
export function LineLabel({ edge, at, isEditing, onChange }: LineLabelProps) {
  if (!edge.label && !isEditing) return null;
  return (
    <div
      data-part={edge.id}
      data-line
      data-editing={isEditing || undefined}
      data-colour={edge.colour ?? undefined}
      className={styles.lineLabel}
      style={{ left: at.x, top: at.y }}
    >
      {isEditing ? (
        <WritingField
          label="Label"
          isLine
          value={edge.label}
          onChange={onChange}
          maxLength={200}
          placeholder="Label"
          autoFocus
        />
      ) : (
        edge.label
      )}
    </div>
  );
}
