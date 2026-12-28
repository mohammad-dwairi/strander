import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { commitsKey } from "./cache";

/**
 * The commits of a branch, or of all of them, the newest first, a part at a time. `find` is in their message or starts their hash, and
 * `author` in the name or the address of who made them.
 */
export function useCommits(
  codebase: CodebaseOfProject,
  branch: string | null,
  find: string | null,
  author: string | null,
) {
  return useInfiniteQuery({
    queryKey: [...commitsKey(codebase.id), branch, find, author],
    queryFn: ({ pageParam: skip }) =>
      call("list_commits", { codebase, branch, find, author, skip }),
    initialPageParam: 0,
    getNextPageParam: ({ next }) => next,
    placeholderData: keepPreviousData,
  });
}
