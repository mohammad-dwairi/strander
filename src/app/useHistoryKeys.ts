import { useEffect } from "react";

/**
 * Goes back with ⌘[ and forward with ⌘]. In code these keys indent a line in many editors, which Tab and ⇧Tab do here, as
 * in IntelliJ. ⌃[ is left alone, because it is Escape in a terminal.
 */
export function useHistoryKeys(
  onStep: (by: -1 | 1) => void,
  isCovered: boolean,
) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const { metaKey, altKey, ctrlKey, shiftKey } = event;
      if (!metaKey || altKey || ctrlKey || shiftKey) return;
      // The place of the key, because many keyboards have other signs there.
      const by = ({ BracketLeft: -1, BracketRight: 1 } as const)[event.code];
      if (!by) return;
      // Before the editor of code and the terminal, which would take the keys.
      event.preventDefault();
      event.stopPropagation();
      if (!isCovered) onStep(by);
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () =>
      window.removeEventListener("keydown", onKey, { capture: true });
  }, [onStep, isCovered]);
}
