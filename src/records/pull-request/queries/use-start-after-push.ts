import { useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { startKey } from "./cache";

/** The same once after a push, for what is offered then. */
export function useStartAfterPush(
  codebase: CodebaseOfProject,
  branch: string | null,
  pushedAt: number,
) {
  return useQuery({
    queryKey: [...startKey(codebase.id), branch, "pushed", pushedAt],
    queryFn: () => call("start_pull_request", { codebase, into: null }),
    staleTime: Infinity,
  });
}
