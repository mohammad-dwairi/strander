import { useState } from "react";

/** The narrowest and the widest a panel at a side can be made. In a narrow window it is drawn narrower than it was made. */
const NARROWEST = 220;
const WIDEST = 640;

/** The same for the height of a panel at the bottom. */
const LOWEST = 120;
const HIGHEST = 1200;

const HIDDEN = "hidden";
const shownKeyOf = (panel: string) => `shown-${panel}`;

/**
 * Whether the person has a panel open on this Mac. Until they show or hide it, it is as `first` says. In a window that
 * begins with it open or hidden, `start` says which.
 */
export function usePanelShown(
  panel:
    | "contents"
    | "trackers"
    | "code"
    | "commit"
    | "pull-requests"
    | "activity"
    | "work",
  first = true,
  start?: boolean,
) {
  const [isShown, setShown] = useState(() => {
    if (start !== undefined) return start;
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

/** How wide the person made a panel at a side on this Mac, or its first width. */
export const usePanelWidth = (
  panel: "contents" | "details" | "ticket" | "activity",
  first: number,
) => useKeptSize(`width-${panel}`, first, NARROWEST, WIDEST);

/** How high the person made a panel at the bottom on this Mac, or its first height. */
export const usePanelHeight = (panel: "terminal" | "git", first: number) =>
  useKeptSize(`height-${panel}`, first, LOWEST, HIGHEST);

function useKeptSize(key: string, first: number, least: number, most: number) {
  const [size, setSize] = useState(() => {
    try {
      const kept = Number(localStorage.getItem(key) ?? first);
      return kept >= least && kept <= most ? kept : first;
    } catch {
      return first;
    }
  });
  return {
    size,
    first,
    least,
    most,
    onChange(size: number) {
      setSize(size);
      try {
        localStorage.setItem(key, String(size));
      } catch {
        // Storage that is refused or full changes only how large the next launch draws it.
      }
    },
  };
}
