import { useEffect } from "react";

/** Does what a key does with ⌘, and nothing while a dialog is in front of the window: what is typed there would be lost. */
export function useCommandKey(
  key: string,
  {
    isShift = false,
    isCovered,
  }: { readonly isShift?: boolean; readonly isCovered: boolean },
  onPress: () => void,
) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const isIt =
        event.key.toLowerCase() === key &&
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey === isShift &&
        !event.altKey;
      if (!isIt) return;
      event.preventDefault();
      if (!isCovered) onPress();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [key, isShift, isCovered, onPress]);
}
