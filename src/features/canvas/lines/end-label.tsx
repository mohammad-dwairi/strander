import { WritingField } from "../../../components/controls";
import type { CanvasEdge } from "../../../ipc/types/canvas-edge";
import type { EndAt } from "../../../records/canvas";
import styles from "../board/board.module.css";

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
export function EndLabel({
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
