import { useEffect } from "react";

/**
 * Has the first press after a drag work, for a view whose content is dragged. WebKit never tells the page that the press
 * which began the drag is over, so it takes the next one for a second button of the same press: it tells a `mousedown`
 * without the `pointerdown` before it, which is all that React Aria listens to, and the person's click does nothing.
 */
export function usePressAfterDrag() {
  useEffect(() => {
    const listening = new AbortController();
    // The end of a drag is not told when the dragged element is gone by then.
    window.addEventListener("dragstart", mendNextPress, {
      capture: true,
      signal: listening.signal,
    });
    return () => listening.abort();
  }, []);
}

/** Waits also when the view is gone by then: the next press can be anywhere. */
function mendNextPress() {
  const waiting = new AbortController();
  const options = { capture: true, signal: waiting.signal };
  window.addEventListener("pointerdown", () => waiting.abort(), options);
  window.addEventListener(
    "mousedown",
    ({ target, button, buttons, clientX, clientY }) => {
      waiting.abort();
      target?.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          cancelable: true,
          composed: true,
          // The mouse is always the first.
          pointerId: 1,
          pointerType: "mouse",
          isPrimary: true,
          pressure: 0.5,
          button,
          buttons,
          clientX,
          clientY,
        }),
      );
    },
    options,
  );
}
