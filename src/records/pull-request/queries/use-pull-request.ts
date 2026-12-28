import { useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { AGAIN, ofCodebase } from "./cache";

/** A pull request with its checks, its commits and what was said about it. */
export function usePullRequest(codebase: CodebaseOfProject, number: number) {
  return useQuery({
    queryKey: [...ofCodebase(codebase.id), "one", number],
    queryFn: () => call("read_pull_request", { codebase, number }),
    refetchInterval: AGAIN,
  });
}
