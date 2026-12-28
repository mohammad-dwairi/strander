import { useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import { queryKey } from "./cache";

/** Every workspace: Personal first, and then the oldest first. */
export function useWorkspaces() {
  return useQuery({ queryKey, queryFn: () => call("list_workspaces", {}) });
}
