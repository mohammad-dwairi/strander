import { useState } from "react";

/** The narrowest and the widest a panel at a side can be made. In a narrow window it is drawn narrower than it was made. */
export const NARROWEST = 220;
export const WIDEST = 640;

const keyOf = (panel: string) => `width-${panel}`;

const HIDDEN = "hidden";
const shownKeyOf = (panel: string) => `shown-${panel}`;

/** Whether the person has a panel open on this Mac. Until they show or hide it, it is as `first` says. */
export function usePanelShown(panel: "contents" | "activity", first = true) {
  const [isShown, setShown] = useState(() => {
    try {
      const kept = localStorage.getItem(shownKeyOf(panel));
      return kept ? kept !== HIDDEN : first;
    } catch {
      return first;
    }
  });
  return [
    isShown,
    (isShown: boolean) => {
      setShown(isShown);
      try {
        localStorage.setItem(shownKeyOf(panel), isShown ? "shown" : HIDDEN);
      } catch {
        // Storage that is refused or full changes only whether the next launch shows it.
      }
    },
  ] as const;
}

/** How wide the person made a panel on this Mac, or its first width. */
export function usePanelWidth(
  panel: "contents" | "details" | "activity",
  first: number,
) {
  const [width, setWidth] = useState(() => {
    try {
      const kept = Number(localStorage.getItem(keyOf(panel)) ?? first);
      return kept >= NARROWEST && kept <= WIDEST ? kept : first;
    } catch {
      return first;
    }
  });
  return {
    width,
    first,
    setWidth(width: number) {
      setWidth(width);
      try {
        localStorage.setItem(keyOf(panel), String(width));
      } catch {
        // Storage that is refused or full changes only how wide the next launch draws it.
      }
    },
  };
}
