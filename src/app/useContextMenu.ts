import { useEffect } from "react";

/**
 * Keeps the menu of a web page from the window: "Reload" in it would lose what is typed. A view that has a menu of its own
 * opens that one. A text to write in and words that are selected keep the Mac's own, with "Copy" and "Paste", which has
 * neither "Reload" nor "Back". In a debug build "Inspect Element" is in that one.
 */
export function useContextMenu() {
  useEffect(() => {
    const listening = new AbortController();
    window.addEventListener("contextmenu", keepOrRefuse, {
      signal: listening.signal,
    });
    return () => listening.abort();
  }, []);
}

function keepOrRefuse(event: MouseEvent) {
  const { target } = event;
  const isWritten =
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest("input, textarea") !== null);
  if (!isWritten && !isOnSelection(event)) event.preventDefault();
}

/** Whether the press is on words that are selected. Beside them the menu is that of the page. */
function isOnSelection({ clientX: x, clientY: y }: MouseEvent) {
  const selection = getSelection();
  if (!selection || selection.isCollapsed) return false;
  return [...selection.getRangeAt(0).getClientRects()].some(
    ({ left, right, top, bottom }) =>
      left <= x && x <= right && top <= y && y <= bottom,
  );
}
