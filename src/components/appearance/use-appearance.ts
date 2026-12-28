import { useSyncExternalStore } from "react";
import { appearance, onThemeChange } from "./appearance";

export const useAppearance = () =>
  useSyncExternalStore(onThemeChange, () => appearance);
