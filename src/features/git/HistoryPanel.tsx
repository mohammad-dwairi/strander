import { ToggleButton, ToggleButtonGroup } from "react-aria-components";
import { IconButton } from "../../components/Button";
import { MenuItem, MoreMenu } from "../../components/Menu";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { CodeFiles } from "../code/codeFiles";
import { nameOf, type PlaceOfWorktree } from "../code/places";
import { CommitsView } from "./CommitsView";
import { GitError } from "./GitProblem";
import styles from "./HistoryPanel.module.css";
import type { HistoryView } from "./history";
import { useAllowWorktrees, useGitTasks, useWorktrees } from "./queries";
import { WorktreeDetails } from "./WorktreeDetails";
import { WorktreeList } from "./WorktreeList";

export interface HistoryPanelProps {
  readonly codebase: CodebaseOfProject;
  /** Whether the person lets Strander read the worktrees of the repository. */
  readonly readsWorktrees: boolean;
  readonly files: CodeFiles;
  readonly view: HistoryView;
  readonly onView: (view: HistoryView) => void;
  readonly now: Date;
  /** Shows what a commit changed in a file. */
  readonly onOpen: (commit: string, path: string) => void;
  /** Shows what was changed in a file of a worktree. */
  readonly onOpenInWorktree: (worktree: PlaceOfWorktree, path: string) => void;
  /** Asks what a new pull request of the checked-out branch says, where these are turned on. */
  readonly onCreatePull?: () => void;
  readonly onHide: () => void;
}

/** The commits of a codebase, or the worktrees of its repository. */
export function HistoryPanel({
  codebase,
  readsWorktrees,
  files,
  view,
  onView,
  now,
  onOpen,
  onOpenInWorktree,
  onCreatePull,
  onHide,
}: HistoryPanelProps) {
  const tasks = useGitTasks(codebase, files);
  const allow = useAllowWorktrees(codebase);
  const hasWorktrees = view.hasWorktrees ?? false;
  return (
    <section aria-label="Git" className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Git</h2>
        <ToggleButtonGroup
          aria-label="View"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[hasWorktrees ? "worktrees" : "commits"]}
          onSelectionChange={(keys) =>
            onView({ ...view, hasWorktrees: keys.has("worktrees") })
          }
          className={styles.views}
        >
          <ToggleButton id="commits" className={styles.view}>
            Commits
          </ToggleButton>
          <ToggleButton id="worktrees" className={styles.view}>
            Worktrees
          </ToggleButton>
        </ToggleButtonGroup>
        <p role="status" className={styles.doing}>
          {tasks.current?.do === "fetch" && "Fetching…"}
        </p>
        {hasWorktrees && readsWorktrees && (
          <MoreMenu>
            <MenuItem
              name="Stop reading worktrees"
              onAction={() => allow.mutate(false)}
            />
          </MoreMenu>
        )}
        <IconButton icon="minus" label="Hide Git" onPress={onHide} />
      </header>
      {allow.error && (
        <div className={styles.problem}>
          <GitError error={allow.error} />
        </div>
      )}
      {hasWorktrees ? (
        <WorktreesView
          codebase={codebase}
          isAllowed={readsWorktrees}
          view={view}
          onView={onView}
          now={now}
          onOpen={onOpenInWorktree}
        />
      ) : (
        <CommitsView
          codebase={codebase}
          tasks={tasks}
          view={view}
          onView={onView}
          now={now}
          onOpen={onOpen}
          onCreatePull={onCreatePull}
        />
      )}
    </section>
  );
}

function WorktreesView({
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
