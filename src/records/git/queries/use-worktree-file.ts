import { useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { AGAIN } from "../../codebase";
import { worktreeKey } from "./cache";

/** The text of a file of a worktree in the last commit there, and as it is on the disk by now. */
export function useWorktreeFile(
  codebase: CodebaseOfProject,
  worktree: string,
  path: string,
) {
  return useQuery({
    queryKey: [...worktreeKey(codebase.id), "file", worktree, path],
    queryFn: () =>
      call("read_worktree_file", { worktree: { codebase, worktree }, path }),
    refetchInterval: AGAIN,
    gcTime: 0,
  });
}
