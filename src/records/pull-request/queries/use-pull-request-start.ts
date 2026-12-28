import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { startKey } from "./cache";

/** What a pull request of the checked-out branch would say, or what stands in its way. It is asked anew each time. */
export function usePullRequestStart(
  codebase: CodebaseOfProject,
  branch: string | null,
  into: string | null = null,
) {
  return useQuery({
    queryKey: [...startKey(codebase.id), branch, into],
    queryFn: () => call("start_pull_request", { codebase, into }),
    gcTime: 0,
    refetchOnWindowFocus: false,
    // Another branch to merge into leaves the fields where they are.
    placeholderData: keepPreviousData,
  });
}
