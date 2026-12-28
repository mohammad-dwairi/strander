import { useSyncExternalStore } from "react";
import type { Terminals } from "./terminals";

export const useTerminals = (terminals: Terminals) =>
  useSyncExternalStore(terminals.subscribe, terminals.state);
