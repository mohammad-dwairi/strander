import { useSyncExternalStore } from "react";
import { keymap, subscribe } from "./keymap";

/** All chords, for a view that shows many. */
export const useKeymap = () => useSyncExternalStore(subscribe, () => keymap);
