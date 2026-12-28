import { useLayoutEffect, useRef, useState } from "react";
import type { Stop } from "./history";

/** How long a page may take until it is as high as it was, in milliseconds. */
const PATIENCE = 1500;
const keyOf = ({ projectId, itemId }: Stop) => `${projectId} ${itemId}`;

/** How far each place was scrolled, for a person who comes back to it. `here` is what each side has, and `at` the side in use. */
export function useKeptScroll(here: readonly Stop[], at: 0 | 1) {
  const tops = useRef(new Map<string, number>());
  const first = useRef<HTMLDivElement>(null);
  const second = useRef<HTMLDivElement>(null);
  const [contentRefs] = useState([first, second] as const);
  const stop = useRef<() => void>(undefined);

  /** Scrolls to where the person was in a place, once it is drawn. What they do in it meanwhile goes before. */
  const comeBackTo = (place: Stop, side: 0 | 1) => {
    stop.current?.();
    const box = contentRefs[side].current ?? first.current;
    if (!box) return;
    const top = tops.current.get(keyOf(place)) ?? 0;
    const end = performance.now() + PATIENCE;
    let frame = requestAnimationFrame(function scroll() {
      box.scrollTop = top;
      // What is in the page is read first, so it can be too low yet.
      if (Math.abs(box.scrollTop - top) < 2 || performance.now() > end)
        return cancel();
      frame = requestAnimationFrame(scroll);
    });
    const acts = ["wheel", "pointerdown", "keydown"] as const;
    function cancel() {
      cancelAnimationFrame(frame);
      stop.current = undefined;
      for (const act of acts) box!.removeEventListener(act, cancel, true);
    }
    stop.current = cancel;
    for (const act of acts)
      box.addEventListener(act, cancel, { capture: true, passive: true });
  };

  // What goes from one side to the other, or is on both, is at the same place there.
  const now = here.map(keyOf);
  const before = useRef(now);
  useLayoutEffect(() => {
    const last = before.current;
    before.current = now;
    const side = now.findIndex(
      (key, side) =>
        key !== last[side] && here[side].itemId && last.includes(key),
    );
    if (side >= 0) comeBackTo(here[side], side as 0 | 1);
  });

  return {
    /** The elements that scroll, one of each side. */
    contentRefs,

    /** Keeps how far the page is scrolled, before the person leaves it. */
    keepScroll() {
      // One that they came back to and that is not drawn yet is still as they left it.
      if (stop.current) return;
      here.forEach((_, side) => {
        const top = contentRefs[side].current?.scrollTop;
        // Of what is on both sides, the one in use says it.
        if (top !== undefined && (side === at || now[side] !== now[at]))
          tops.current.set(now[side], top);
      });
    },

    comeBackTo,
  };
}
