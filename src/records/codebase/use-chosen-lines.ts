import { useSyncExternalStore } from "react";
import type { CodeFiles } from "./code-files";

/** The lines that are selected in an open file. */
export const useChosenLines = (files: CodeFiles, id?: string) =>
  useSyncExternalStore(files.subscribe, () => files.all().get(id ?? "")?.lines);
