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
import {
  kindWords,
  projectKinds,
  workspaceKinds,
} from "../features/items/kindWords";
import { Mark } from "../features/Mark";
import type { ItemKind } from "../ipc/types/ItemKind";
import type { ItemSummary } from "../ipc/types/ItemSummary";
import type { Project } from "../ipc/types/Project";
import styles from "./Contents.module.css";

const HOME = "home";
const PROJECTS = "projects";
/** The key of a group of the workspace's own items, apart from those of the open project. */
const ownGroup = (kind: ItemKind) => `own-${kind}`;

/** What a person can create from the contents. */
export type Creation = ItemKind | "project";

export interface ContentsProps {
  readonly projects: readonly Project[];
  /** The id of the project on screen, or nothing for the workspace's home. */
  readonly openId?: string;
  /** What the open project holds. */
  readonly items: readonly ItemSummary[];
  /** What the workspace holds outside its projects. */
  readonly ownItems: readonly ItemSummary[];
  /** The id of the item on screen, or nothing for a home page. */
  readonly itemId?: string;
  /** What cannot be created now, because the list it goes into is not read. */
  readonly blocked: readonly Creation[];
  readonly onGoTo: (id?: string) => void;
  /** Goes to an item of a project, or to one of the workspace itself. */
  readonly onOpenItem: (id: string, projectId?: string) => void;
  /** Creates a plan or a note in what is open, and a scratch or a project in the workspace. */
  readonly onCreate: (what: Creation) => void;
  readonly onHide: () => void;
}

/** Everything in the workspace, as a tree: one Tab stop, in which the arrow keys move and Return goes to a row. */
export function Contents({
  projects,
  openId,
  items,
  ownItems,
  itemId,
  blocked,
  onGoTo,
  onOpenItem,
  onCreate,
  onHide,
}: ContentsProps) {
  const [folded, setFolded] = useState<ReadonlySet<Key>>(() => new Set());
  const groups = projectKinds.filter((kind) => has(items, kind));
  const ownGroups = workspaceKinds.filter((kind) => has(ownItems, kind));
  const rows: Key[] = [
    PROJECTS,
    ...projects.map(({ id }) => id),
    ...groups,
    ...ownGroups.map(ownGroup),
  ];
  const folders: Key[] = [PROJECTS, ...groups, ...ownGroups.map(ownGroup)];
  const newItem = (kind: ItemKind) => (
    <MenuItem
      icon={<KindIcon kind={kind} />}
      name={`New ${kindWords[kind].one}`}
      isDisabled={blocked.includes(kind)}
      onAction={() => onCreate(kind)}
    />
  );
  return (
    <section aria-label="Contents" className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Contents</h2>
        <Menu label="New" trigger={<IconButton icon="plus" label="New" />}>
          {openId && newItem("plan")}
          {newItem("note")}
          {openId && <MenuLine />}
          {newItem("scratch")}
          <MenuItem
            icon={<Icon name="folder" />}
            name="New project"
            shortcut="⌘N"
            isDisabled={blocked.includes("project")}
            onAction={() => onCreate("project")}
          />
        </Menu>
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
            if (folders.includes(key)) toggle(key);
            else if (items.some(({ id }) => id === key))
              onOpenItem(String(key), openId);
            else if (ownItems.some(({ id }) => id === key))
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
                {project.id === openId &&
                  groups.map((kind) => groupRow(kind, kind, items))}
              </TreeItem>
            ))}
          </TreeItem>
        )}
        {ownGroups.map((kind) => groupRow(ownGroup(kind), kind, ownItems))}
      </Tree>
    </section>
  );

  function groupRow(
    key: string,
    kind: ItemKind,
    items: readonly ItemSummary[],
  ) {
    const { many } = kindWords[kind];
    return (
      <TreeItem key={key} id={key} textValue={many} className={styles.row}>
        <TreeItemContent>
          <Chevron isFolded={folded.has(key)} />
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

const has = (items: readonly ItemSummary[], kind: ItemKind) =>
  items.some((item) => item.kind === kind);

function Chevron({ isFolded }: { readonly isFolded: boolean }) {
  return (
    <Button slot="chevron" className={styles.chevron}>
      <Icon name={isFolded ? "chevron-right" : "chevron-down"} />
    </Button>
  );
}
