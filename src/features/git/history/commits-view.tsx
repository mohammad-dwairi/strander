import { useState } from "react";
import { IconButton } from "../../../components/controls";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import type { Commit } from "../../../ipc/types/commit";
import {
  type GitTasks,
  type HistoryView,
  shortHash,
  useBranches,
  useFreshCommits,
  useGitState,
  useSettled,
} from "../../../records/git";
import { NewBranch } from "../bar";
import { GitProblem } from "../problem";
import { BranchList } from "./branch-list";
import { CommitDetails } from "./commit-details";
import { CommitList } from "./commit-list";
import styles from "./history-panel.module.css";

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
