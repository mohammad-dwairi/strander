import { useSyncExternalStore } from "react";
import { onThemeChange, root } from "./appearance";

const isLight = () => root.dataset.theme === "light";

/** Whether the app is light now. */
export const useIsLight = () => useSyncExternalStore(onThemeChange, isLight);
