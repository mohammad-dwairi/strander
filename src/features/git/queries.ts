import {
  skipToken,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { CommandError } from "../../ipc/types/CommandError";
import type { PullKind } from "../../ipc/types/PullKind";
import type { CodeFiles } from "../code/codeFiles";
import { AGAIN } from "../code/queries";

/** A repository that takes long to be read is read less often, so that it is at rest most of the time. */
const REST = 10;

const stateKey = (codebaseId?: string) => ["git-state", codebaseId ?? ""];
const branchesKey = (codebaseId: string) => ["git-branches", codebaseId];

/** How long the last reading of each codebase took, in milliseconds. */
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

/** The text of a file as it is on the disk by now. Nothing is read of one that is gone. */
export function useFileNow(
  codebase: CodebaseOfProject,
  path: string,
  isThere: boolean,
) {
  return useQuery({
    queryKey: ["git-now", codebase.id, path],
    queryFn: isThere
      ? async () =>
          (await call("read_code_file", { codebase, path, known: null }))!.text
      : skipToken,
    refetchInterval: AGAIN,
    gcTime: 0,
  });
}

/** Every branch that can be checked out, the ones with the newest commit first. */
export function useBranches(codebase: CodebaseOfProject) {
  return useQuery({
    queryKey: branchesKey(codebase.id),
    queryFn: () => call("list_branches", codebase),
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
  | { readonly do: "switch" | "create"; readonly name: string }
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
      return call("create_branch", { codebase, name: task.name });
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
      [stateKey(codebase.id), branchesKey(codebase.id)].map((queryKey) =>
        cache.invalidateQueries({ queryKey }),
      ),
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
