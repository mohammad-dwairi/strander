import { useState } from "react";
import { IconButton } from "../../components/Button";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { CodeFiles } from "../code/codeFiles";
import { BranchList } from "./BranchList";
import { CommitDetails } from "./CommitDetails";
import { CommitList } from "./CommitList";
import { GitProblem } from "./GitProblem";
import styles from "./HistoryPanel.module.css";
import { type HistoryView, shortHash, useSettled } from "./history";
import { NewBranch } from "./NewBranch";
import {
  useBranches,
  useFreshCommits,
  useGitState,
  useGitTasks,
} from "./queries";

export interface HistoryPanelProps {
  readonly codebase: CodebaseOfProject;
  readonly files: CodeFiles;
  readonly view: HistoryView;
  readonly onView: (view: HistoryView) => void;
  readonly now: Date;
  /** Shows what a commit changed in a file. */
  readonly onOpen: (commit: string, path: string) => void;
  readonly onHide: () => void;
}

/** The branches of a codebase, their commits, and what each of these changed. */
export function HistoryPanel({
  codebase,
  files,
  view,
  onView,
  now,
  onOpen,
  onHide,
}: HistoryPanelProps) {
  const { data: state } = useGitState(codebase);
  const branches = useBranches(codebase, true);
  useFreshCommits(codebase.id, branches.data, state?.head);
  const tasks = useGitTasks(codebase, files);
  const [isNewOpen, setNewOpen] = useState(false);
  const commit = useSettled(view.commit, 80);
  const isBusy = tasks.current !== undefined;
  return (
    <section aria-label="Git" className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Git</h2>
        <p role="status" className={styles.doing}>
          {tasks.current?.do === "fetch" && "Fetching…"}
        </p>
        <IconButton icon="minus" label="Hide Git" onPress={onHide} />
      </header>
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
              onPress={() => setNewOpen(true)}
            />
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
        />
        <CommitDetails
          codebase={codebase}
          commit={view.commit && commit}
          onOpen={onOpen}
        />
      </div>
      {isNewOpen && (
        <NewBranch
          from={
            state?.branch ?? (state?.head ? shortHash(state.head) : "No branch")
          }
          tasks={tasks}
          onClose={() => setNewOpen(false)}
        />
      )}
    </section>
  );
}
