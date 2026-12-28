import type { GitTasks } from "../../../records/git";
import { GitError } from "./git-error";

/** Why the last thing that Git was asked to do failed, and what the person can do about it. */
export function GitProblem({ tasks }: { readonly tasks: GitTasks }) {
  const { failed, dismiss, run } = tasks;
  if (!failed) return null;
  const pull = (kind: "merge" | "rebase") => () =>
    void run({ do: "pull", kind });
  return (
    <GitError
      error={failed.error}
      actions={
        failed.error.code === "git.diverged"
          ? [
              { name: "Merge", onPress: pull("merge") },
              { name: "Rebase", onPress: pull("rebase") },
            ]
          : [{ name: "Dismiss", onPress: dismiss }]
      }
    />
  );
}
