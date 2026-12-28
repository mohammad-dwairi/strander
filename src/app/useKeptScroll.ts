import { useRef } from "react";
import type { Stop } from "./history";

/** How long a page may take until it is as high as it was, in milliseconds. */
const PATIENCE = 1500;
const keyOf = ({ projectId, itemId }: Stop) => `${projectId} ${itemId}`;

/** How far each place was scrolled, for a person who comes back to it. */
export function useKeptScroll(here: Stop) {
  const tops = useRef(new Map<string, number>());
  const element = useRef<HTMLDivElement>(null);
  const stop = useRef<() => void>(undefined);

  return {
    contentRef: element,

    /** Keeps how far the page is scrolled, before the person leaves it. */
    keepScroll() {
      // One that they came back to and that is not drawn yet is still as they left it.
      if (element.current && !stop.current)
        tops.current.set(keyOf(here), element.current.scrollTop);
    },

    /** Scrolls to where the person was in a place, once it is drawn. What they do in it meanwhile goes before. */
    comeBackTo(place: Stop) {
      stop.current?.();
      const box = element.current;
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
    },
  };
}
