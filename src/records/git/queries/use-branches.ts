import { useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { AGAIN } from "../../codebase";
import { branchesKey } from "./cache";

/**
 * Every branch, here and of the remotes, the ones with the newest commit first. While it is watched it is read again and
 * again: an AI app or a terminal commits too.
 */
export function useBranches(codebase: CodebaseOfProject, isWatched = false) {
  return useQuery({
    queryKey: branchesKey(codebase.id),
    queryFn: () => call("list_branches", codebase),
    refetchInterval: isWatched && AGAIN,
  });
}
