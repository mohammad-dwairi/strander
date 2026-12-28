import { useSyncExternalStore } from "react";
import type { CodeFiles } from "./code-files";

export const useCodeFiles = (files: CodeFiles) =>
  useSyncExternalStore(files.subscribe, files.all);
