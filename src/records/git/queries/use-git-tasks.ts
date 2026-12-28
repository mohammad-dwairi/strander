import {
  useMutation,
  useMutationState,
  useQueryClient,
} from "@tanstack/react-query";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import type { CommandError } from "../../../ipc/types/command-error";
import type { CodeFiles } from "../../codebase";
import { branchesKey, commitsKey } from "./cache";
import { carryOut, type GitTask, unsaved } from "./carry-out";

export const stateKey = (codebaseId?: string) => [
  "git-state",
  codebaseId ?? "",
];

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
