import type { useGitTasks } from "./use-git-tasks";

/** A repository that takes long to be read is read less often, so that it is at rest most of the time. */
export const REST = 10;

export const branchesKey = (codebaseId: string) => ["git-branches", codebaseId];

export const commitsKey = (codebaseId: string) => ["git-commits", codebaseId];

export const worktreeKey = (codebaseId: string) => ["git-worktree", codebaseId];

export type GitTasks = ReturnType<typeof useGitTasks>;
