import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import resize from "../components/ResizeHandle.module.css";
import styles from "./SplitHandle.module.css";

/** How much of the page each side has, on the element around both. */
export const SHARES = ["--share-left", "--share-right"] as const;

const KEY = "share-left";
const HALF = 0.5;
/** The least and the most of the page that the left side can have. */
const LEAST = 0.2;
const MOST = 0.8;
const STEP = 0.02;

const limit = (share: number) => Math.min(MOST, Math.max(LEAST, share));

/** How much of the page the person gave to the left side on this Mac, or half of it. */
export function useShare() {
  const [share, setShare] = useState(() => {
    try {
      const kept = Number(localStorage.getItem(KEY) ?? HALF);
      return kept >= LEAST && kept <= MOST ? kept : HALF;
    } catch {
      return HALF;
    }
  });
  return {
    share,
    onShare(share: number) {
      setShare(share);
      try {
        localStorage.setItem(KEY, String(share));
      } catch {
        // Storage that is refused or full changes only how the next launch parts the page.
      }
    },
  };
}

/**
 * The line between the two sides of the page. The pointer drags it, the arrow keys move it, and a double click makes both
 * sides as wide as each other.
 */
export function SplitHandle({ share, onShare }: ReturnType<typeof useShare>) {
  const dragged = useRef<number>(undefined);
  const onPointerMove = (event: PointerEvent) => {
    if (dragged.current === undefined) return;
    const around = event.currentTarget.closest("main")!;
    const { left, width } = around.getBoundingClientRect();
    const to = limit((event.clientX - left) / width);
    dragged.current = to;
    // Only the style follows the pointer, so that nothing in the window is drawn again at each step.
    around.style.setProperty(SHARES[0], `${to}`);
    around.style.setProperty(SHARES[1], `${1 - to}`);
  };
  const onDragEnd = () => {
    const to = dragged.current;
    dragged.current = undefined;
    if (to !== undefined && to !== share) onShare(to);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const by = { ArrowLeft: -STEP, ArrowRight: STEP }[event.key];
    if (!by) return;
    event.preventDefault();
    onShare(limit(share + by));
  };
  return (
    <div className={styles.gap}>
      <div
        role="separator"
        aria-label="Resize the two sides"
        aria-orientation="vertical"
        aria-valuenow={Math.round(share * 100)}
        aria-valuemin={LEAST * 100}
        aria-valuemax={MOST * 100}
        tabIndex={0}
        data-side="left"
        className={resize.handle}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture?.(event.pointerId);
          dragged.current = share;
        }}
        onPointerMove={onPointerMove}
        onPointerUp={onDragEnd}
        onLostPointerCapture={onDragEnd}
        onDoubleClick={() => onShare(HALF)}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}
