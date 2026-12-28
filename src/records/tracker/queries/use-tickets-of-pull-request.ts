import { useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { linkedKey } from "./cache";

/** The tickets that are linked to a pull request. */
export function useTicketsOfPullRequest(
  codebase: CodebaseOfProject,
  number: number,
) {
  return useQuery({
    queryKey: [
      ...linkedKey(codebase.projectId),
      "pull-request",
      codebase.id,
      number,
    ],
    queryFn: () => call("list_tickets_of_pull_request", { codebase, number }),
  });
}
