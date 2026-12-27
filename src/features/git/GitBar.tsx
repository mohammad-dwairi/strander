import { useState } from "react";
import { Button } from "react-aria-components";
import { IconButton } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { Menu, MenuItem, MenuLine } from "../../components/Menu";
import { PickDialog } from "../../components/PickDialog";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { GitState } from "../../ipc/types/GitState";
import type { CodeFiles } from "../code/codeFiles";
import { countsOf } from "./changes";
import styles from "./Git.module.css";
import { GitProblem } from "./GitProblem";
import { NewBranch } from "./NewBranch";
import { useBranches, useGitTasks } from "./queries";

/** How many branches the menu offers. All of them are found by typing. */
const RECENT = 6;

export interface GitBarProps {
  readonly codebase: CodebaseOfProject;
  readonly state: GitState;
  readonly files: CodeFiles;
  /** Shows what was changed, to commit it. Without it, that is on screen already. */
  readonly onCommit?: () => void;
}

/** The branch of a codebase, what goes to and comes from its remote, and how much was changed since the last commit. */
export function GitBar({ codebase, state, files, onCommit }: GitBarProps) {
  const tasks = useGitTasks(codebase, files);
  const [dialog, setDialog] = useState<"new" | "all">();
  const isBusy = tasks.current !== undefined;
  const counts = countsOf(state.changes);
  const { branch, ahead, behind } = state;
  const name = branch ?? state.head?.slice(0, 7) ?? "No branch";
  return (
    <div className={styles.bar}>
      <div className={styles.controls}>
        <Menu
          label="Branches"
          trigger={
            <Button aria-label={`Branch ${name}`} className={styles.branch}>
              <Icon name="branch" />
              <span className={styles.name}>{name}</span>
              <Icon name="chevron-down" />
            </Button>
          }
        >
          <Recent
            codebase={codebase}
            current={branch}
            isBusy={isBusy}
            onSwitch={(name) => void tasks.run({ do: "switch", name })}
            onAll={() => setDialog("all")}
          />
          <MenuItem
            icon={<Icon name="plus" />}
            name="New branch…"
            isDisabled={isBusy}
            onAction={() => setDialog("new")}
          />
          <MenuItem
            icon={<Icon name="fetch" />}
            name="Fetch"
            isDisabled={isBusy}
            onAction={() => void tasks.run({ do: "fetch" })}
          />
        </Menu>
        <IconButton
          icon="pull"
          label={behind ? `Pull ${commits(behind)}` : "Pull"}
          count={behind || undefined}
          isDisabled={isBusy}
          onPress={() => void tasks.run({ do: "pull", kind: "usual" })}
        />
        <IconButton
          icon="push"
          label={ahead ? `Push ${commits(ahead)}` : "Push"}
          count={ahead || undefined}
          isDisabled={isBusy}
          onPress={() => void tasks.run({ do: "push" })}
        />
      </div>
      {onCommit && counts.length > 0 && (
        <Button className={styles.counts} onPress={onCommit}>
          {counts.map(({ colour, count }) => (
            <span key={colour} data-change={colour}>
              {count} {colour === "conflicted" ? "in conflict" : colour}
            </span>
          ))}
        </Button>
      )}
      <p role="status" className={styles.doing}>
        {tasks.current && doing[tasks.current.do]}
      </p>
      <GitProblem tasks={tasks} />
      {dialog === "new" && (
        <NewBranch
          from={name}
          tasks={tasks}
          onClose={() => setDialog(undefined)}
        />
      )}
      {dialog === "all" && (
        <AllBranches
          codebase={codebase}
          current={branch}
          onPick={(name) => {
            setDialog(undefined);
            if (name !== branch) void tasks.run({ do: "switch", name });
          }}
          onClose={() => setDialog(undefined)}
        />
      )}
    </div>
  );
}

const commits = (count: number) =>
  count === 1 ? "1 commit" : `${count} commits`;

const doing = {
  commit: "Committing…",
  switch: "Switching the branch…",
  create: "Starting the branch…",
  fetch: "Fetching…",
  pull: "Pulling…",
  push: "Pushing…",
};

interface BranchesProps {
  readonly codebase: CodebaseOfProject;
  readonly current: string | null;
}

/** The branches that were worked on last, the one that is checked out first. */
function Recent({
  codebase,
  current,
  isBusy,
  onSwitch,
  onAll,
}: BranchesProps & {
  readonly isBusy: boolean;
  readonly onSwitch: (name: string) => void;
  readonly onAll: () => void;
}) {
  const { data = [] } = useBranches(codebase);
  const others = data.filter(({ name }) => name !== current);
  // One that is only at the remote is found among all of them.
  const recent = others.filter(({ isRemote }) => !isRemote).slice(0, RECENT);
  return (
    <>
      {current && (
        <MenuItem icon={<Icon name="branch" />} name={current} isCurrent />
      )}
      {recent.map(({ name }) => (
        <MenuItem
          key={name}
          icon={<Icon name="branch" />}
          name={name}
          isDisabled={isBusy}
          onAction={() => onSwitch(name)}
        />
      ))}
      {others.length > recent.length && (
        <MenuItem
          icon={<Icon name="more" />}
          name="All branches…"
          isDisabled={isBusy}
          onAction={onAll}
        />
      )}
      <MenuLine />
    </>
  );
}

function AllBranches({
  codebase,
  current,
  onPick,
  onClose,
}: BranchesProps & {
  readonly onPick: (name: string) => void;
  readonly onClose: () => void;
}) {
  const { data = [] } = useBranches(codebase);
  return (
    <PickDialog
      title="Switch the branch"
      find="Find a branch"
      rows={data.map(({ name }) => ({
        id: name,
        name,
        icon: <Icon name={name === current ? "check" : "branch"} />,
      }))}
      noMatch="No branch has these letters in its name."
      onPick={onPick}
      onClose={onClose}
    />
  );
}
