import { useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { AGAIN, ofCodebase } from "./cache";

/** The open pull requests. What was read last stays when GitHub cannot be asked. */
export function usePullRequests(codebase: CodebaseOfProject) {
  return useQuery({
    queryKey: [...ofCodebase(codebase.id), "list"],
    queryFn: () => call("list_pull_requests", codebase),
    refetchInterval: AGAIN,
  });
}
