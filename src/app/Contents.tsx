import { useState } from "react";
import {
  Button,
  type Key,
  Tree,
  TreeItem,
  TreeItemContent,
} from "react-aria-components";
import { IconButton } from "../components/Button";
import { Icon } from "../components/Icon";
import { Mark } from "../features/Mark";
import type { Project } from "../ipc/types/Project";
import styles from "./Contents.module.css";

const HOME = "home";
const PROJECTS = "projects";

export interface ContentsProps {
  readonly projects: readonly Project[];
  /** The id of the project on screen, or nothing for the workspace's home. */
  readonly openId?: string;
  readonly canCreate: boolean;
  readonly onGoTo: (id?: string) => void;
  readonly onCreate: () => void;
  readonly onHide: () => void;
}

/** Everything in the workspace, as a tree: one Tab stop, in which the arrow keys move and Return goes to a row. */
export function Contents({
  projects,
  openId,
  canCreate,
  onGoTo,
  onCreate,
  onHide,
}: ContentsProps) {
  const [expanded, setExpanded] = useState<ReadonlySet<Key>>(
    () => new Set([PROJECTS]),
  );
  const areProjectsShown = expanded.has(PROJECTS);
  return (
    <section aria-label="Contents" className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Contents</h2>
        <IconButton
          icon="plus"
          label="New project"
          shortcut="⌘N"
          isDisabled={!canCreate}
          onPress={onCreate}
        />
        <IconButton icon="minus" label="Hide contents" onPress={onHide} />
      </header>
      <Tree
        aria-label="Contents"
        className={styles.tree}
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[openId ?? HOME]}
        onSelectionChange={(keys) => {
          for (const key of keys) {
            if (key === PROJECTS) toggle();
            else onGoTo(key === HOME ? undefined : String(key));
          }
        }}
        expandedKeys={expanded}
        onExpandedChange={setExpanded}
      >
        <TreeItem id={HOME} textValue="Home" className={styles.row}>
          <TreeItemContent>
            <span className={styles.chevron} />
            <Icon name="home" />
            <span className={styles.name}>Home</span>
          </TreeItemContent>
        </TreeItem>
        {projects.length > 0 && (
          <TreeItem id={PROJECTS} textValue="Projects" className={styles.row}>
            <TreeItemContent>
              <Button slot="chevron" className={styles.chevron}>
                <Icon
                  name={areProjectsShown ? "chevron-down" : "chevron-right"}
                />
              </Button>
              <Icon name="folder" />
              <span className={styles.name}>Projects</span>
            </TreeItemContent>
            {projects.map((project) => (
              <TreeItem
                key={project.id}
                id={project.id}
                textValue={project.details.name}
                className={styles.row}
              >
                <TreeItemContent>
                  <span className={styles.chevron} />
                  <Mark
                    name={project.details.name}
                    colour={project.colour}
                    size="small"
                  />
                  <span className={styles.name}>{project.details.name}</span>
                </TreeItemContent>
              </TreeItem>
            ))}
          </TreeItem>
        )}
      </Tree>
    </section>
  );

  function toggle() {
    setExpanded(new Set(areProjectsShown ? [] : [PROJECTS]));
  }
}
