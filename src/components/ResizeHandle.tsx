import { type KeyboardEvent, type PointerEvent, useRef } from "react";
import styles from "./ResizeHandle.module.css";

export interface ResizeHandleProps {
  /** Names the panel that it resizes. */
  readonly label: string;
  /** The side that the panel is on. */
  readonly side: "left" | "right";
  /** The custom property that holds the width, on the element around both. */
  readonly property: `--${string}`;
  readonly width: number;
  /** The width that a double click gives back. */
  readonly first: number;
  readonly narrowest: number;
  readonly widest: number;
  readonly onChange: (width: number) => void;
}

const STEP = 16;

/**
 * The edge of a panel, in the element beside it. The pointer drags it, the arrow keys move it, and a double click gives
 * the first width back.
 */
export function ResizeHandle({
  label,
  side,
  property,
  width,
  first,
  narrowest,
  widest,
  onChange,
}: ResizeHandleProps) {
  const drag = useRef<{ x: number; from: number; to: number }>(undefined);
  const towards = side === "left" ? 1 : -1;
  const limit = (width: number) =>
    Math.round(Math.min(widest, Math.max(narrowest, width)));
  /** The width on screen, which a narrow window can keep under the one that was chosen. */
  const drawn = (handle: HTMLElement) => {
    const beside = handle.parentElement;
    const panel =
      side === "left"
        ? beside?.previousElementSibling
        : beside?.nextElementSibling;
    return panel?.getBoundingClientRect().width || width;
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const handle = event.currentTarget;
    const from = drawn(handle);
    handle.setPointerCapture?.(event.pointerId);
    drag.current = { x: event.clientX, from, to: from };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const { current } = drag;
    if (!current) return;
    const to = limit(current.from + (event.clientX - current.x) * towards);
    if (to === limit(current.to)) return;
    current.to = to;
    // Only the style follows the pointer, so that nothing in the window is drawn again at each step.
    const around = event.currentTarget.parentElement?.parentElement;
    around?.style.setProperty(property, `${to}px`);
  };
  const onDragEnd = () => {
    const { current } = drag;
    drag.current = undefined;
    if (current && current.to !== current.from) onChange(current.to);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -STEP, ArrowRight: STEP }[event.key];
    if (!step) return;
    event.preventDefault();
    onChange(limit(drawn(event.currentTarget) + step * towards));
  };

  return (
    <div
      role="separator"
      aria-label={label}
      aria-orientation="vertical"
      aria-valuenow={width}
      aria-valuemin={narrowest}
      aria-valuemax={widest}
      tabIndex={0}
      data-side={side}
      className={styles.handle}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onDragEnd}
      onLostPointerCapture={onDragEnd}
      onDoubleClick={() => onChange(first)}
      onKeyDown={onKeyDown}
    />
  );
}
