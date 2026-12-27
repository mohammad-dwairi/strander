import { Banner } from "../../components/Banner";
import type { CommandError } from "../../ipc/types/CommandError";
import { errorWords } from "../words";
import styles from "./Git.module.css";
import type { GitTasks } from "./queries";

/** What Git or a hook said when it refused something, if nothing else tells why. */
const saidIn = ({ details }: CommandError) => {
  const said = (details as { said?: unknown } | undefined)?.said;
  return typeof said === "string" && said !== "" ? said : undefined;
};

/** Why something could not be read, in words, and in those of Git when there are no better ones. */
export function GitError({
  error,
  actions,
}: {
  readonly error: CommandError;
  readonly actions?: readonly { name: string; onPress: () => void }[];
}) {
  const said = saidIn(error);
  return (
    <div className={styles.problem}>
      <Banner actions={actions}>{errorWords(error)}</Banner>
      {said && (
        <pre tabIndex={0} aria-label="What Git said" className={styles.said}>
          {said}
        </pre>
      )}
    </div>
  );
}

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
