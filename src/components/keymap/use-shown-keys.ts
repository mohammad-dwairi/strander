import { useSyncExternalStore } from "react";
import type { ActionId } from "./actions";
import { shownKeys, subscribe } from "./keymap";

/** The same, for a view that goes along with a change. */
export const useShownKeys = (id?: ActionId) =>
  useSyncExternalStore(subscribe, () => (id ? shownKeys(id) : undefined));
