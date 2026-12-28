import { useSyncExternalStore } from "react";
import { onThemeChange, root } from "./appearance";

/** The colour of the project on screen, or nothing where Strander has its own. */
export const useProjectColour = () =>
  useSyncExternalStore(onThemeChange, () => root.dataset.project);
