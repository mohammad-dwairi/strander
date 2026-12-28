import { type RefObject, useLayoutEffect, useRef } from "react";

/**
 * Moves the focus to the side in use, once a change of it is drawn and a menu that closes has given the focus back to where
 * it was. It goes to the text there when the person asked to go on in it, and else to the page around that.
 */
export function useFocusSide(
  sides: readonly RefObject<HTMLElement | null>[],
  at: 0 | 1,
) {
  const used = useRef(at);
  useLayoutEffect(() => {
    used.current = at;
  }, [at]);
  return (isToWrite = false) =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const element = sides[used.current].current;
        const text =
          isToWrite &&
          element?.querySelector<HTMLElement>("[contenteditable=true]");
        (text || element)?.focus({ preventScroll: true });
      }),
    );
}
