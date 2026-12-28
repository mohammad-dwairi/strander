import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import type { PullRequestRead } from "../../../ipc/types/pull-request-read";
import { ofCodebase } from "./cache";

/** The files that a pull request changes, as it was read. They stay on screen while those of a new commit are read. */
export function usePullRequestFiles(
  codebase: CodebaseOfProject,
  { number, base, head }: Pick<PullRequestRead, "number" | "base" | "head">,
) {
  return useQuery({
    queryKey: [...ofCodebase(codebase.id), "files", number, base, head],
    queryFn: () =>
      call("list_pull_request_files", { codebase, number, base, head }),
    // Two commits never change.
    staleTime: Infinity,
    placeholderData: keepPreviousData,
  });
}
