import { useState } from "react";
import { keepOfWindow } from "../../components/window-storage";

export const HIDDEN = "hidden";

export const shownKeyOf = (panel: string) => `shown-${panel}`;

export type Panel =
  | "contents"
  | "trackers"
  | "code"
  | "commit"
  | "pull-requests"
  | "activity"
  | "work";

export const keepPanelShown = (panel: Panel, isShown: boolean) =>
  keepOfWindow(shownKeyOf(panel), isShown ? "shown" : HIDDEN);

export function useKeptSize(
  key: string,
  first: number,
  least: number,
  most: number,
) {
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
