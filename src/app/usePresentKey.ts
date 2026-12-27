import { useEffect } from "react";

type Keys = Pick<
  KeyboardEvent,
  "code" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey"
>;

/** ⌥⌘P, by the place of the key, because ⌥ changes the sign that it types. */
export const isPresentKey = (event: Keys) =>
  event.code === "KeyP" &&
  (event.metaKey || event.ctrlKey) &&
  event.altKey &&
  !event.shiftKey;

/** Presents the open document with ⌥⌘P. Nothing where there is none, or where something is in front of it. */
export function usePresentKey(onPresent?: () => void) {
  useEffect(() => {
    if (!onPresent) return;
    const onKey = (event: KeyboardEvent) => {
      if (!isPresentKey(event)) return;
      event.preventDefault();
      onPresent();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onPresent]);
}
