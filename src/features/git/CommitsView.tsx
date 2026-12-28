import { useState } from "react";
import { IconButton } from "../../components/Button";
import type { Commit } from "../../ipc/types/Commit";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import { BranchList } from "./BranchList";
import { CommitDetails } from "./CommitDetails";
import { CommitList } from "./CommitList";
import { GitProblem } from "./GitProblem";
import styles from "./HistoryPanel.module.css";
import { type HistoryView, shortHash, useSettled } from "./history";
import { NewBranch } from "./NewBranch";
import {
  type GitTasks,
  useBranches,
  useFreshCommits,
  useGitState,
} from "./queries";

export interface CommitsViewProps {
  readonly codebase: CodebaseOfProject;
  readonly tasks: GitTasks;
  readonly view: HistoryView;
  readonly onView: (view: HistoryView) => void;
  readonly now: Date;
  /** Shows what a commit changed in a file. */
  readonly onOpen: (commit: string, path: string) => void;
  readonly onCreatePull?: () => void;
}

/** The branches of a codebase, their commits, and what each of these changed. */
export function CommitsView({
  codebase,
  tasks,
  view,
  onView,
  now,
  onOpen,
  onCreatePull,
}: CommitsViewProps) {
  const { data: state } = useGitState(codebase);
  const branches = useBranches(codebase, true);
  useFreshCommits(codebase.id, branches.data, state?.head);
  /** The commit where a new branch starts, or null for what is checked out, while its name is asked for. */
  const [newAt, setNewAt] = useState<Commit | null>();
  const commit = useSettled(view.commit, 80);
  const isBusy = tasks.current !== undefined;
  return (
    <>
      <div className={styles.columns}>
        <section aria-label="Branches" className={styles.branches}>
          <header className={styles.top}>
            <h3 className={styles.label}>Branches</h3>
            <IconButton
              icon="fetch"
              label="Fetch"
              isDisabled={isBusy}
              onPress={() => void tasks.run({ do: "fetch" })}
            />
            <IconButton
              icon="plus"
              label="New branch…"
              isDisabled={isBusy}
              onPress={() => setNewAt(null)}
            />
            {onCreatePull && state?.branch && (
              <IconButton
                icon="pull-request"
                label="Create pull request…"
                isDisabled={isBusy}
                onPress={onCreatePull}
              />
            )}
          </header>
          {tasks.failed?.task.do === "fetch" && (
            <div className={styles.problem}>
              <GitProblem tasks={tasks} />
            </div>
          )}
          <BranchList
            branches={branches.data}
            current={state?.branch}
            chosen={view.branch}
            onChoose={(branch) => onView({ ...view, branch })}
          />
        </section>
        <CommitList
          codebase={codebase}
          view={view}
          current={state?.branch}
          now={now}
          onView={onView}
          onNewBranch={isBusy ? undefined : setNewAt}
        />
        <CommitDetails
          codebase={codebase}
          commit={view.commit && commit}
          onOpen={onOpen}
        />
      </div>
      {newAt !== undefined && (
        <NewBranch
          at={newAt?.id}
          from={
            newAt
              ? `${shortHash(newAt.id)}, “${newAt.subject}”`
              : (state?.branch ??
                (state?.head ? shortHash(state.head) : "No branch"))
          }
          tasks={tasks}
          onClose={() => setNewAt(undefined)}
        />
      )}
    </>
  );
}
