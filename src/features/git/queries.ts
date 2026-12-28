import {
  keepPreviousData,
  skipToken,
  useInfiniteQuery,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { call } from "../../ipc/commands";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { Codebase } from "../../ipc/types/Codebase";
import type { CommandError } from "../../ipc/types/CommandError";
import type { PullKind } from "../../ipc/types/PullKind";
import type { CodeFiles } from "../code/codeFiles";
import { AGAIN, codebasesKey } from "../code/queries";
import { noteSaved } from "../lastSaved";

/** A repository that takes long to be read is read less often, so that it is at rest most of the time. */
const REST = 10;

const stateKey = (codebaseId?: string) => ["git-state", codebaseId ?? ""];
const branchesKey = (codebaseId: string) => ["git-branches", codebaseId];
const commitsKey = (codebaseId: string) => ["git-commits", codebaseId];

/** How often a worktree is read that is in the list alone, in milliseconds. */
const SELDOM = 10_000;

const worktreesKey = (codebaseId: string) => ["git-worktrees", codebaseId];
const worktreeKey = (codebaseId: string) => ["git-worktree", codebaseId];

/** How long the last reading of each codebase and worktree took, in milliseconds. */
const took = new Map<string, number>();

/**
 * What was changed in a codebase since its last commit, or null when it has no Git. While it is watched it is read again and
 * again, because other programs change it too.
 */
export function useGitState(codebase?: CodebaseOfProject, isWatched = true) {
  return useQuery({
    queryKey: stateKey(codebase?.id),
    queryFn: codebase
      ? async () => {
          const start = performance.now();
          try {
            return await call("read_git_state", codebase);
          } finally {
            took.set(codebase.id, performance.now() - start);
          }
        }
      : skipToken,
    refetchInterval:
      isWatched &&
      (() => Math.max(AGAIN, REST * (took.get(codebase?.id ?? "") ?? 0))),
  });
}

/** The text of a file in the last commit, or null when it has no such file. Nothing is read without a commit. */
export function useCommitted(
  codebase: CodebaseOfProject,
  path: string,
  head?: string | null,
) {
  return useQuery({
    queryKey: ["git-committed", codebase.id, head, path],
    queryFn: head
      ? () => call("read_committed_file", { codebase, path })
      : skipToken,
    // A commit never changes.
    staleTime: Infinity,
    gcTime: 0,
  });
}

/** Which commit wrote each line of a file, as one commit has the file. Nothing is asked without a commit. */
export function useBlame(
  codebase: CodebaseOfProject,
  path: string,
  commit?: string | null,
) {
  return useQuery({
    queryKey: ["git-blame", codebase.id, commit, path],
    queryFn: commit
      ? () => call("read_blame", { codebase, commit, path })
      : skipToken,
    // A commit never changes.
    staleTime: Infinity,
  });
}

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

/** Reads the commits again each time that a branch or what is checked out moves. */
export function useFreshCommits(codebaseId: string, ...moved: unknown[]) {
  const cache = useQueryClient();
  const before = useRef(moved);
  useEffect(() => {
    const was = before.current;
    before.current = moved;
    if (moved.some((one, at) => was[at] !== undefined && was[at] !== one))
      void cache.invalidateQueries({ queryKey: commitsKey(codebaseId) });
  });
}

/** What a commit says, and which files it changed. */
export function useCommit(codebase: CodebaseOfProject, commit?: string) {
  return useQuery({
    queryKey: ["git-commit", codebase.id, commit],
    queryFn: commit
      ? () => call("read_commit", { codebase, commit })
      : skipToken,
    // A commit never changes.
    staleTime: Infinity,
  });
}

/** The text of a file before a commit and after it. */
export function useCommitFile(
  codebase: CodebaseOfProject,
  commit: string | undefined,
  path: string,
) {
  return useQuery({
    queryKey: ["git-commit-file", codebase.id, commit, path],
    queryFn: commit
      ? () => call("read_commit_file", { codebase, commit, path })
      : skipToken,
    staleTime: Infinity,
    gcTime: 0,
  });
}

/** The worktrees of the repository, the main one first. An agent makes one at any time. */
export function useWorktrees(codebase: CodebaseOfProject, isShown = true) {
  return useQuery({
    queryKey: worktreesKey(codebase.id),
    queryFn: isShown ? () => call("list_worktrees", codebase) : skipToken,
    refetchInterval: AGAIN,
  });
}

/** What was changed in a worktree since its last commit. Nothing is read without an id. */
export function useWorktree(
  codebase: CodebaseOfProject,
  worktree?: string,
  isChosen = false,
) {
  const timed = `${codebase.id} ${worktree}`;
  return useQuery({
    queryKey: [...worktreeKey(codebase.id), "state", worktree],
    queryFn: worktree
      ? async () => {
          const start = performance.now();
          try {
            return await call("read_worktree", { codebase, worktree });
          } finally {
            took.set(timed, performance.now() - start);
          }
        }
      : skipToken,
    refetchInterval: () =>
      Math.max(isChosen ? AGAIN : SELDOM, REST * (took.get(timed) ?? 0)),
  });
}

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

/** Lets Strander read the worktrees of a codebase, or not any more. */
export function useAllowWorktrees(codebase: CodebaseOfProject) {
  const cache = useQueryClient();
  const { workspaceId, projectId, id } = codebase;
  return useMutation({
    mutationFn: (isAllowed: boolean) =>
      call("allow_worktrees", { codebase, isAllowed }),
    onSuccess: (changed) => {
      noteSaved(cache, workspaceId);
      cache.setQueryData<Codebase[]>(
        codebasesKey(workspaceId, projectId),
        (all) => all?.map((one) => (one.id === id ? changed : one)),
      );
      // What was read before is gone too, also from a tab.
      void cache.resetQueries({ queryKey: worktreeKey(id) });
    },
  });
}

/** What a person can ask Git to do. */
export type GitTask =
  | {
      readonly do: "commit";
      readonly message: string;
      readonly paths: string[];
      readonly isPushed: boolean;
    }
  | { readonly do: "rollback"; readonly paths: string[] }
  | { readonly do: "switch"; readonly name: string }
  /** `at` is the hash of the commit where it starts, or null for what is checked out. */
  | {
      readonly do: "create";
      readonly name: string;
      readonly at: string | null;
    }
  | { readonly do: "pull"; readonly kind: PullKind }
  | { readonly do: "fetch" | "push" };

/** What stands in the way of a task when something that is typed could not be saved. */
const unsaved: CommandError = {
  kind: "user",
  code: "git.unsaved",
  message: "A file could not be saved.",
};

function carryOut(codebase: CodebaseOfProject, task: GitTask) {
  switch (task.do) {
    case "commit": {
      const { message, paths } = task;
      return call("commit_files", { codebase, message, paths });
    }
    case "rollback":
      return call("rollback_files", { codebase, paths: task.paths });
    case "switch":
      return call("switch_branch", { codebase, name: task.name });
    case "create":
      return call("create_branch", {
        codebase,
        name: task.name,
        at: task.at,
      });
    case "pull":
      return call("pull_commits", { codebase, kind: task.kind });
    case "fetch":
      return call("fetch_commits", codebase);
    case "push":
      return call("push_commits", codebase);
  }
}

/**
 * Lets Git do one thing after another in a codebase. Which one is under way, and why the last one failed, is the same for every
 * view, and stays when the one that asked is gone.
 */
export function useGitTasks(codebase: CodebaseOfProject, files: CodeFiles) {
  const cache = useQueryClient();
  const mutationKey = ["git", codebase.id];
  const refresh = async () => {
    files.checkAll(codebase.id);
    await Promise.all(
      [
        stateKey(codebase.id),
        branchesKey(codebase.id),
        commitsKey(codebase.id),
      ].map((queryKey) => cache.invalidateQueries({ queryKey })),
    );
  };
  const { mutateAsync } = useMutation({
    mutationKey,
    mutationFn: async (task: GitTask) => {
      // Git takes what the disk has.
      const isSaved =
        task.do === "fetch" ||
        task.do === "push" ||
        (await files.settle(codebase.id));
      if (!isSaved) throw unsaved;
      await carryOut(codebase, task);
    },
    onSettled: () => refresh(),
    gcTime: Infinity,
  });
  const last = useMutationState({
    filters: { mutationKey },
    select: ({ state }) => ({
      task: state.variables as GitTask,
      isPending: state.status === "pending",
      isDone: state.status === "success",
      at: state.submittedAt,
      error: state.error as CommandError | null,
    }),
  }).at(-1);
  const dismiss = () => {
    const done = cache.getMutationCache().findAll({ mutationKey });
    for (const mutation of done)
      if (mutation.state.status !== "pending")
        cache.getMutationCache().remove(mutation);
  };

  return {
    /** What is under way. */
    current: last?.isPending ? last.task : undefined,
    /** What failed, until something else is done. */
    failed:
      last?.error && !last.isPending
        ? { task: last.task, error: last.error }
        : undefined,
    /** When the last thing was done, if that was a push. */
    pushedAt: last?.isDone && last.task.do === "push" ? last.at : undefined,
    dismiss,
    /** Reads everything again at once. */
    refresh,
    /** Does something, and says whether it is done. A commit that could not be pushed is done all the same. */
    async run(task: GitTask) {
      if (cache.isMutating({ mutationKey }) > 0) return false;
      dismiss();
      try {
        await mutateAsync(task);
      } catch {
        return false;
      }
      if (task.do === "commit" && task.isPushed)
        void mutateAsync({ do: "push" }).catch(() => undefined);
      return true;
    },
  };
}

export type GitTasks = ReturnType<typeof useGitTasks>;
