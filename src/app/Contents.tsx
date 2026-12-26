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
import { Menu, MenuItem, MenuLine } from "../components/Menu";
import { KindIcon } from "../features/items/KindIcon";
import { kinds, kindWords } from "../features/items/kindWords";
import { Mark } from "../features/Mark";
import type { ItemKind } from "../ipc/types/ItemKind";
import type { ItemSummary } from "../ipc/types/ItemSummary";
import type { Project } from "../ipc/types/Project";
import styles from "./Contents.module.css";

const HOME = "home";
const PROJECTS = "projects";

export interface ContentsProps {
  readonly projects: readonly Project[];
  /** The id of the project on screen, or nothing for the workspace's home. */
  readonly openId?: string;
  /** What the open project holds. */
  readonly items: readonly ItemSummary[];
  /** The id of the item on screen, or nothing for a home page. */
  readonly itemId?: string;
  readonly canCreate: boolean;
  readonly onGoTo: (id?: string) => void;
  readonly onOpenItem: (id: string) => void;
  readonly onCreate: () => void;
  /** Creates an item in the open project, or nothing while there is none to create it in. */
  readonly onCreateItem?: (kind: ItemKind) => void;
  readonly onHide: () => void;
}

/** Everything in the workspace, as a tree: one Tab stop, in which the arrow keys move and Return goes to a row. */
export function Contents({
  projects,
  openId,
  items,
  itemId,
  canCreate,
  onGoTo,
  onOpenItem,
  onCreate,
  onCreateItem,
  onHide,
}: ContentsProps) {
  const [folded, setFolded] = useState<ReadonlySet<Key>>(() => new Set());
  const groups = kinds.filter((kind) => items.some((i) => i.kind === kind));
  const rows = [PROJECTS, ...projects.map(({ id }) => id), ...groups];
  const isGroup = (key: Key): key is ItemKind =>
    groups.some((kind) => kind === key);
  const create = (
    <IconButton
      icon="plus"
      label={onCreateItem ? "New" : "New project"}
      shortcut={onCreateItem ? undefined : "⌘N"}
      isDisabled={!canCreate}
      onPress={onCreateItem ? undefined : onCreate}
    />
  );
  return (
    <section aria-label="Contents" className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Contents</h2>
        {onCreateItem ? (
          <Menu label="New" trigger={create}>
            {kinds.map((kind) => (
              <MenuItem
                key={kind}
                icon={<KindIcon kind={kind} />}
                name={`New ${kindWords[kind].one}`}
                onAction={() => onCreateItem(kind)}
              />
            ))}
            <MenuLine />
            <MenuItem
              icon={<Icon name="folder" />}
              name="New project"
              onAction={onCreate}
            />
          </Menu>
        ) : (
          create
        )}
        <IconButton icon="minus" label="Hide contents" onPress={onHide} />
      </header>
      <Tree
        aria-label="Contents"
        className={styles.tree}
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[itemId ?? openId ?? HOME]}
        onSelectionChange={(keys) => {
          for (const key of keys) {
            if (key === PROJECTS || isGroup(key)) toggle(key);
            else if (items.some(({ id }) => id === key))
              onOpenItem(String(key));
            else onGoTo(key === HOME ? undefined : String(key));
          }
        }}
        expandedKeys={rows.filter((key) => !folded.has(key))}
        onExpandedChange={(open) =>
          setFolded(new Set(rows.filter((key) => !open.has(key))))
        }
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
              <Chevron isFolded={folded.has(PROJECTS)} />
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
                  {project.id === openId && groups.length > 0 ? (
                    <Chevron isFolded={folded.has(project.id)} />
                  ) : (
                    <span className={styles.chevron} />
                  )}
                  <Mark
                    name={project.details.name}
                    colour={project.colour}
                    size="small"
                  />
                  <span className={styles.name}>{project.details.name}</span>
                </TreeItemContent>
                {project.id === openId && groups.map(groupRow)}
              </TreeItem>
            ))}
          </TreeItem>
        )}
      </Tree>
    </section>
  );

  function groupRow(kind: ItemKind) {
    const { many } = kindWords[kind];
    return (
      <TreeItem key={kind} id={kind} textValue={many} className={styles.row}>
        <TreeItemContent>
          <Chevron isFolded={folded.has(kind)} />
          <Icon name="folder" />
          <span className={styles.name}>{many}</span>
        </TreeItemContent>
        {items
          .filter((item) => item.kind === kind)
          .map(({ id, title }) => (
            <TreeItem key={id} id={id} textValue={title} className={styles.row}>
              <TreeItemContent>
                <span className={styles.chevron} />
                <KindIcon kind={kind} />
                <span className={styles.name}>{title}</span>
              </TreeItemContent>
            </TreeItem>
          ))}
      </TreeItem>
    );
  }

  function toggle(key: Key) {
    const next = new Set(folded);
    if (!next.delete(key)) next.add(key);
    setFolded(next);
  }
}

function Chevron({ isFolded }: { readonly isFolded: boolean }) {
  return (
    <Button slot="chevron" className={styles.chevron}>
      <Icon name={isFolded ? "chevron-right" : "chevron-down"} />
    </Button>
  );
}
