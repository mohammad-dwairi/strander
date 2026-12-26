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
import { latest } from "../features/items/latest";
import { Mark } from "../features/Mark";
import type { ItemKind } from "../ipc/types/ItemKind";
import type { ItemSummary } from "../ipc/types/ItemSummary";
import type { Project } from "../ipc/types/Project";
import styles from "./Contents.module.css";
import { type Listed, listId } from "./lists";

const HOME = "home";
/** The most rows of a group. The others are on the page that its last row leads to. */
const MOST = 10;

export interface ContentsProps {
  /** The open project, or nothing for the workspace itself. */
  readonly project?: Project;
  /** What the open project holds, or the workspace outside its projects. */
  readonly items: readonly ItemSummary[];
  /** The id of the item or of the list on screen, or nothing for the home page. */
  readonly openId?: string;
  /** What cannot be created now, because the list it goes into is not read. */
  readonly blocked: readonly Listed[];
  readonly onHome: () => void;
  /** Goes to an item, or to the page with all of a kind. */
  readonly onOpen: (id: string) => void;
  /** Creates a plan or a note in what is open, and a scratch or a project in the workspace. */
  readonly onCreate: (what: Listed) => void;
  readonly onHide: () => void;
}

/**
 * What is in the open project, or in the workspace itself, as a tree: one Tab stop, in which the arrow keys move and
 * Return goes to a row. It never lists the projects, because there can be hundreds of them.
 */
export function Contents({
  project,
  items,
  openId,
  blocked,
  onHome,
  onOpen,
  onCreate,
  onHide,
}: ContentsProps) {
  const [folded, setFolded] = useState<ReadonlySet<Key>>(() => new Set());
  const folders = (project ? projectKinds : workspaceKinds).filter((kind) =>
    items.some((item) => item.kind === kind),
  );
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
          {project && newItem("plan")}
          {newItem("note")}
          {project && <MenuLine />}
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
        selectedKeys={[openId ?? HOME]}
        onSelectionChange={(keys) => {
          for (const key of keys) {
            if (folders.some((kind) => kind === key)) toggle(key);
            else if (key === HOME) onHome();
            else onOpen(String(key));
          }
        }}
        expandedKeys={folders.filter((kind) => !folded.has(kind))}
        onExpandedChange={(open) =>
          setFolded(new Set(folders.filter((kind) => !open.has(kind))))
        }
      >
        <TreeItem
          id={HOME}
          textValue={project?.details.name ?? "Home"}
          className={styles.row}
        >
          <TreeItemContent>
            <span className={styles.chevron} />
            {project ? (
              <Mark
                name={project.details.name}
                colour={project.colour}
                size="small"
              />
            ) : (
              <Icon name="home" />
            )}
            <span className={styles.name}>
              {project?.details.name ?? "Home"}
            </span>
          </TreeItemContent>
        </TreeItem>
        {!project && (
          <TreeItem
            id={listId("project")}
            textValue="Projects"
            className={styles.row}
          >
            <TreeItemContent>
              <span className={styles.chevron} />
              <Icon name="folder" />
              <span className={styles.name}>Projects</span>
            </TreeItemContent>
          </TreeItem>
        )}
        {folders.map(group)}
      </Tree>
    </section>
  );

  function group(kind: ItemKind) {
    const { many } = kindWords[kind];
    const all = items.filter((item) => item.kind === kind);
    const last = latest(all, MOST);
    // They keep the order of the list, so that a row stays where it is while its item is written.
    const shown = all.filter(
      (item) => last.includes(item) || item.id === openId,
    );
    return (
      <TreeItem key={kind} id={kind} textValue={many} className={styles.row}>
        <TreeItemContent>
          <Chevron isFolded={folded.has(kind)} />
          <Icon name="folder" />
          <span className={styles.name}>{many}</span>
        </TreeItemContent>
        {shown.map(({ id, title }) => (
          <TreeItem key={id} id={id} textValue={title} className={styles.row}>
            <TreeItemContent>
              <span className={styles.chevron} />
              <KindIcon kind={kind} />
              <span className={styles.name}>{title}</span>
            </TreeItemContent>
          </TreeItem>
        ))}
        {all.length > MOST && (
          <TreeItem
            id={listId(kind)}
            textValue={`Show all ${all.length} ${many.toLowerCase()}`}
            className={styles.row}
          >
            <TreeItemContent>
              <span className={styles.chevron} />
              <span className={styles.all}>Show all {all.length}</span>
            </TreeItemContent>
          </TreeItem>
        )}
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
