import { useEffect, useEffectEvent } from "react";

/** How long the two presses can take, in milliseconds. */
const SOON = 400;

/** Does what ⇧ pressed twice does. A press with anything else in it, such as a capital letter, is none of the two. */
export function useDoubleShift(onPress: () => void, isOff = false) {
  const press = useEffectEvent(onPress);
  useEffect(() => {
    if (isOff) return;
    /** When the key went down, for the press before and for the one that is held. */
    let before: number | undefined;
    let held: number | undefined;
    const forget = () => (before = held = undefined);
    const onDown = (event: KeyboardEvent) => {
      const { key, metaKey, ctrlKey, altKey, repeat, isComposing } = event;
      if (key !== "Shift" || metaKey || ctrlKey || altKey || repeat)
        return void forget();
      if (isComposing) return void forget();
      held = event.timeStamp;
    };
    const onUp = (event: KeyboardEvent) => {
      const now = event.timeStamp;
      if (event.key !== "Shift" || held === undefined || now - held > SOON)
        return void forget();
      const isSecond = before !== undefined && held - before <= SOON;
      before = isSecond ? undefined : held;
      held = undefined;
      if (isSecond) press();
    };
    // Before a terminal or an editor, which can keep a key to themselves.
    const options = { capture: true };
    window.addEventListener("keydown", onDown, options);
    window.addEventListener("keyup", onUp, options);
    window.addEventListener("pointerdown", forget, options);
    window.addEventListener("blur", forget);
    return () => {
      window.removeEventListener("keydown", onDown, options);
      window.removeEventListener("keyup", onUp, options);
      window.removeEventListener("pointerdown", forget, options);
      window.removeEventListener("blur", forget);
    };
  }, [isOff]);
}
