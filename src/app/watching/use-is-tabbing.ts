import { useEffect, useRef } from "react";

/** Whether the person moves the focus with the key for it. A menu or a dialog that closes moves it too, and leads nobody there. */
export function useIsTabbing() {
  const isTabbing = useRef(false);
  useEffect(() => {
    const listening = new AbortController();
    const options = { capture: true, signal: listening.signal };
    window.addEventListener(
      "keydown",
      ({ key }) => (isTabbing.current = key === "Tab"),
      options,
    );
    window.addEventListener(
      "pointerdown",
      () => (isTabbing.current = false),
      options,
    );
    return () => listening.abort();
  }, []);
  return () => isTabbing.current;
}
