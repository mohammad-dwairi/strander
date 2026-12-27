import { memo } from "react";
import { WritingField } from "../../components/WritingField";
import type { CanvasEdge } from "../../ipc/types/CanvasEdge";
import type { LineStyle } from "../../ipc/types/LineStyle";
import styles from "./Board.module.css";
import {
  type Box,
  curveBetween,
  type EndAt,
  endsOf,
  headsAt,
  type Point,
  type Shift,
} from "./geometry";

/** A line with what is at its ends, without anything to press. */
export function Curve({
  from,
  to,
  bends,
  style,
}: {
  readonly from: EndAt;
  readonly to: EndAt;
  readonly bends?: readonly Point[];
  readonly style?: LineStyle;
}) {
  return (
    <>
      <path
        className={styles.stroke}
        data-style={style}
        d={curveBetween(from, to, bends).path}
      />
      {[from, to].flatMap((end, side) =>
        headsAt(end).map(({ path, look }, index) => (
          <path
            key={`${side}-${index}`}
            className={styles.head}
            data-look={look}
            d={path}
          />
        )),
      )}
    </>
  );
}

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

/** Whether a line goes to the left of one of its ends, or up from it where it leaves at the side. */
function goesBack(
  ends: { readonly from: EndAt; readonly to: EndAt },
  bends: readonly Point[],
  end: "from" | "to",
) {
  const { point, side } = ends[end];
  const other = ends[end === "from" ? "to" : "from"].point;
  const next = bends.at(end === "from" ? 0 : -1) ?? other;
  return side === "top" || side === "bottom"
    ? next.x < point.x
    : next.y < point.y;
}

interface EndLabelProps {
  readonly edge: CanvasEdge;
  readonly end: "from" | "to";
  readonly at: EndAt;
  /** Whether the line goes to the left or up from there, so that its label is on the other side. */
  readonly isBack: boolean;
  readonly isEditing: boolean;
  readonly onChange: (label: string) => void;
}

/** What stands at an end of a line, such as how many of a class there can be, beside it and off its node. */
function EndLabel({
  edge,
  end,
  at: { point, side },
  isBack,
  isEditing,
  onChange,
}: EndLabelProps) {
  const label = end === "from" ? edge.fromLabel : edge.toLabel;
  if (!label && !isEditing) return null;
  return (
    <div
      data-part={edge.id}
      data-line
      data-at={end}
      data-side={side}
      data-back={isBack || undefined}
      data-editing={isEditing || undefined}
      data-colour={edge.colour ?? undefined}
      className={styles.endLabel}
      style={{ left: point.x, top: point.y }}
    >
      {isEditing ? (
        <WritingField
          label={end === "from" ? "Label at the start" : "Label at the end"}
          isLine
          value={label}
          onChange={onChange}
          maxLength={50}
          placeholder="1..*"
          autoFocus
        />
      ) : (
        label
      )}
    </div>
  );
}

export interface EndLabelsProps extends Pick<
  LineProps,
  "edge" | "from" | "to" | "shift"
> {
  /** The end whose label is written. */
  readonly editing?: "from" | "to";
  readonly onChange: (label: string) => void;
}

/** What stands at the two ends of a line. */
export function EndLabels({
  edge,
  from,
  to,
  shift,
  editing,
  onChange,
}: EndLabelsProps) {
  const ends = endsOf(edge, from, to, shift);
  return (["from", "to"] as const).map((end) => (
    <EndLabel
      key={end}
      edge={edge}
      end={end}
      at={ends[end]}
      isBack={goesBack(ends, edge.bends, end)}
      isEditing={editing === end}
      onChange={onChange}
    />
  ));
}
