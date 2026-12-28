import { useState } from "react";
import { readOfWindowOrFirst } from "../../components/window-storage";
import { HIDDEN, keepPanelShown, type Panel, shownKeyOf } from "./panel-widths";

/**
 * Whether the person has a panel open in this window. Until they show or hide it, it is as in the first window, or as
 * `first` says.
 */
export function usePanelShown(panel: Panel, first = true) {
  const [isShown, setShown] = useState(() => {
    const kept = readOfWindowOrFirst(shownKeyOf(panel));
    return kept ? kept !== HIDDEN : first;
  });
  return [
    isShown,
    (isShown: boolean) => {
      setShown(isShown);
      keepPanelShown(panel, isShown);
    },
  ] as const;
}
