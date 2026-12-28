import { useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";

/** How often the remote is looked up, which is on this Mac. */
const REMOTE = 10_000;

/** Where the pull requests of a codebase are, or null when it has no remote. Nothing goes online for it. */
export function useGitHubPlace(codebase: CodebaseOfProject) {
  return useQuery({
    queryKey: ["github-place", codebase.id],
    queryFn: () => call("find_pull_requests", codebase),
    refetchInterval: REMOTE,
  });
}
