import type { KeyboardEvent } from "react";

/** The row of a tree that something is in, with its id. Nothing for the space under the rows. */
export function rowOf(target: EventTarget) {
  const element = (target as Element).closest<HTMLElement>("[data-key]");
  return element ? { element, id: element.dataset.key! } : undefined;
}

/** Whether a key asks for the menu of what has the focus. */
export const asksForMenu = ({ key, shiftKey }: KeyboardEvent) =>
  key === "ContextMenu" || (key === "F10" && shiftKey);

/** Where the menu of a row opens that a key asked for: below it. */
export function belowRow(element: HTMLElement) {
  const { left, bottom } = element.getBoundingClientRect();
  return { x: left + 24, y: bottom };
}
