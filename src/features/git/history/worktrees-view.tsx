import { nameOf } from "../../../records/codebase";
import { useWorktrees } from "../../../records/git";
import { WorktreeDetails, WorktreeList } from "../worktrees";
import type { HistoryPanelProps } from "./history-panel";
import styles from "./history-panel.module.css";

export function WorktreesView({
  codebase,
  isAllowed,
  view,
  onView,
  now,
  onOpen,
}: Pick<HistoryPanelProps, "codebase" | "view" | "onView" | "now"> & {
  readonly isAllowed: boolean;
  readonly onOpen: HistoryPanelProps["onOpenInWorktree"];
}) {
  const { data = [] } = useWorktrees(codebase);
  // The linked folder is in sight elsewhere already.
  const chosen =
    data.find(({ id }) => id === view.worktree) ??
    data.find(({ isLinked }) => !isLinked) ??
    data[0];
  return (
    <div className={styles.columns}>
      <section aria-label="Worktrees" className={styles.worktrees}>
        <WorktreeList
          codebase={codebase}
          isAllowed={isAllowed}
          chosen={chosen?.id}
          now={now}
          onChoose={(worktree) => onView({ ...view, worktree })}
        />
      </section>
      {chosen && (
        <WorktreeDetails
          key={chosen.id}
          codebase={codebase}
          worktree={chosen}
          isAllowed={isAllowed || chosen.isLinked}
          onOpen={(path) =>
            onOpen({ id: chosen.id, name: nameOf(chosen.folder) }, path)
          }
          onShowCommits={(branch) =>
            onView({
              ...view,
              hasWorktrees: false,
              branch,
              find: "",
              author: "",
            })
          }
        />
      )}
    </div>
  );
}
