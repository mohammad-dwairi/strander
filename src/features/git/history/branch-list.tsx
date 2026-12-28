import { useMemo, useState } from "react";
import {
  Button,
  ListLayout,
  Tree,
  TreeItem,
  TreeItemContent,
  Virtualizer,
} from "react-aria-components";
import { Icon } from "../../../components/controls";
import type { Branch } from "../../../ipc/types/branch";
import { groupsOf } from "../../../records/git";
import git from "../git.module.css";
import styles from "./history-panel.module.css";

const ROW_HEIGHT = 24;

/** The row for the commits of every branch. */
const ALL = "all";

export interface BranchListProps {
  readonly branches?: readonly Branch[];
  /** The one that is checked out. */
  readonly current?: string | null;
  /** The one whose commits are listed, or nothing for all of them. */
  readonly chosen?: string;
  readonly onChoose: (branch?: string) => void;
}

/** The branches here and those of each remote. The one that is chosen says which commits are listed. */
export function BranchList({
  branches = [],
  current,
  chosen,
  onChoose,
}: BranchListProps) {
  const groups = useMemo(
    () => groupsOf(branches, current),
    [branches, current],
  );
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const all = groups.flatMap(({ branches }) => branches);
  const setOpen = (open: ReadonlySet<unknown>) =>
    setClosed(
      new Set(groups.map(({ id }) => id).filter((id) => !open.has(id))),
    );
  const press = (key: string) => {
    if (key === ALL) return onChoose();
    const branch = all.find(({ id }) => id === key);
    if (branch) onChoose(branch.name);
  };
  return (
    <div className={git.rows}>
      <Virtualizer layout={ListLayout} layoutOptions={{ rowSize: ROW_HEIGHT }}>
        <Tree
          aria-label="Branches"
          className={git.list}
          selectionMode="single"
          selectionBehavior="replace"
          disallowEmptySelection
          disabledBehavior="selection"
          disabledKeys={groups.map(({ id }) => id)}
          selectedKeys={[
            all.find(({ name }) => name === chosen)?.id ?? (chosen ? "" : ALL),
          ]}
          onSelectionChange={(keys) => {
            const [key] = keys === "all" ? [] : keys;
            if (key !== undefined) press(String(key));
          }}
          expandedKeys={groups
            .map(({ id }) => id)
            .filter((id) => !closed.has(id))}
          onExpandedChange={setOpen}
        >
          <TreeItem id={ALL} textValue="All branches" className={git.row}>
            <TreeItemContent>
              <span className={git.chevron} />
              <span className={git.name}>All branches</span>
            </TreeItemContent>
          </TreeItem>
          {groups.map(({ id, title, branches }) => (
            <TreeItem
              key={id}
              id={id}
              textValue={title}
              hasChildItems
              className={git.row}
            >
              <TreeItemContent>
                <Button slot="chevron" className={git.chevron}>
                  <Icon
                    name={closed.has(id) ? "chevron-right" : "chevron-down"}
                  />
                </Button>
                <span className={git.group}>{title}</span>
              </TreeItemContent>
              {branches.map(({ id, name, title }) => {
                const isCurrent = id === `local/${current}`;
                return (
                  <TreeItem
                    key={id}
                    id={id}
                    textValue={isCurrent ? `${name}, checked out` : name}
                    className={git.row}
                  >
                    <TreeItemContent>
                      <Icon name="branch" />
                      <span
                        className={git.name}
                        data-current={isCurrent || undefined}
                      >
                        {title}
                      </span>
                      {isCurrent && <span className={styles.head}>HEAD</span>}
                    </TreeItemContent>
                  </TreeItem>
                );
              })}
            </TreeItem>
          ))}
        </Tree>
      </Virtualizer>
    </div>
  );
}
