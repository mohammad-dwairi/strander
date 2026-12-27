import { useEffect } from "react";
import type { Terminals } from "../features/terminal/terminals";

/** ⌥F12 goes to the terminal, and hides it when the person is in it. */
export function useTerminalKey(terminals: Terminals, isCovered: boolean) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const { altKey, metaKey, ctrlKey, shiftKey } = event;
      if (event.code !== "F12" || !altKey || metaKey || ctrlKey || shiftKey)
        return;
      // Before the terminal, which would send the keys to its program.
      event.preventDefault();
      event.stopPropagation();
      if (isCovered || event.repeat) return;
      if (terminals.hasFocus()) terminals.hide();
      else terminals.show();
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () =>
      window.removeEventListener("keydown", onKey, { capture: true });
  }, [terminals, isCovered]);
}
