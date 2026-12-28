import { type ReactNode, useState } from "react";
import { Button } from "react-aria-components";
import { IconButton } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { Menu, MenuItem, MenuLine } from "../../components/Menu";
import { PickDialog } from "../../components/PickDialog";
import type { Branch } from "../../ipc/types/Branch";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { GitState } from "../../ipc/types/GitState";
import type { CodeFiles } from "../code/codeFiles";
import { type ChangeColour, countsOf } from "./changes";
import styles from "./Git.module.css";
import { GitProblem } from "./GitProblem";
import { NewBranch } from "./NewBranch";
import { useBranches, useGitTasks } from "./queries";

/** How many branches the menu offers. All of them are found by typing. */
const RECENT = 6;

/** What the bar offers of the pull requests of a codebase, where these are turned on. */
export interface PullRequestOffer {
  /** Asks what a new one of the checked-out branch says. */
  readonly onCreate: () => void;
  /** What comes after a push. */
  readonly afterPush: (pushedAt: number, onDismiss: () => void) => ReactNode;
}

export interface GitBarProps {
  readonly codebase: CodebaseOfProject;
  readonly state: GitState;
  readonly files: CodeFiles;
  /** Shows what was changed, to commit it. Without it, that is on screen already. */
  readonly onCommit?: () => void;
  readonly pulls?: PullRequestOffer;
}

/** The branch of a codebase, what goes to and comes from its remote, and how much was changed since the last commit. */
export function GitBar({
  codebase,
  state,
  files,
  onCommit,
  pulls,
}: GitBarProps) {
  const tasks = useGitTasks(codebase, files);
  const [dialog, setDialog] = useState<"new" | "all">();
  const isBusy = tasks.current !== undefined;
  const counts = countsOf(state.changes);
  const { branch, upstream, ahead, behind } = state;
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
          {pulls && branch && (
            <MenuItem
              icon={<Icon name="pull-request" />}
              name="Create pull request…"
              isDisabled={isBusy}
              onAction={pulls.onCreate}
            />
          )}
        </Menu>
        <IconButton
          icon="pull"
          label={`Pull${behind ? ` ${commits(behind)}` : ""}${upstream ? ` from ${upstream}` : ""}`}
          count={behind || undefined}
          keysOf="pull"
          isDisabled={isBusy}
          onPress={() => void tasks.run({ do: "pull", kind: "usual" })}
        />
        <IconButton
          icon="push"
          label={`Push${ahead ? ` ${commits(ahead)}` : ""}${upstream ? ` to ${upstream}` : ""}`}
          count={ahead || undefined}
          keysOf="push"
          isDisabled={isBusy}
          onPress={() => void tasks.run({ do: "push" })}
        />
      </div>
      {onCommit && counts.length > 0 && (
        <Button className={styles.counts} onPress={onCommit}>
          {counts.map(({ colour, count }) => (
            <span key={colour} data-change={colour}>
              {count} {countWords(colour, count)}
            </span>
          ))}
        </Button>
      )}
      <p role="status" className={styles.doing}>
        {tasks.current && doing[tasks.current.do]}
      </p>
      <GitProblem tasks={tasks} />
      {tasks.pushedAt !== undefined &&
        pulls?.afterPush(tasks.pushedAt, tasks.dismiss)}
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

const countWords = (colour: ChangeColour, count: number) =>
  colour === "conflicted"
    ? `merge ${count === 1 ? "conflict" : "conflicts"}`
    : colour === "removed"
      ? "deleted"
      : colour;

const commits = (count: number) =>
  count === 1 ? "1 commit" : `${count} commits`;

const doing = {
  commit: "Committing…",
  rollback: "Rolling back…",
  switch: "Checking out…",
  create: "Creating the branch…",
  fetch: "Fetching…",
  pull: "Pulling…",
  push: "Pushing…",
};

interface BranchesProps {
  readonly codebase: CodebaseOfProject;
  readonly current: string | null;
}

/** One of a remote that is here already is checked out as the one here. */
const canCheckOut = ({ isRemote, isHere }: Branch) => !isRemote || !isHere;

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
  const others = data
    .filter(canCheckOut)
    .filter(({ name }) => name !== current);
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
      title="Checkout"
      find="Find a branch"
      rows={data.filter(canCheckOut).map(({ name }) => ({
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
