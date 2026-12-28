import { Button, Buttons } from "../../../components/controls";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { useAllowWorktrees } from "../../../records/git";
import styles from "../history/history-panel.module.css";
import { GitError } from "../problem";

/** Asks whether Strander may read the worktrees, because they are in folders that the person did not link. */
export function Allow({ codebase }: { readonly codebase: CodebaseOfProject }) {
  const allow = useAllowWorktrees(codebase);
  return (
    <div className={styles.allow}>
      <h3>Read the worktrees of this repository?</h3>
      <p>
        They can be outside of the folder that you linked. Strander will show
        the uncommitted changes in every worktree of this repository, also in
        those that you or an agent add later. It never writes in them.
      </p>
      {allow.error && <GitError error={allow.error} />}
      <Buttons>
        <Button
          kind="primary"
          isPending={allow.isPending}
          onPress={() => allow.mutate(true)}
        >
          Allow reading
        </Button>
      </Buttons>
    </div>
  );
}
