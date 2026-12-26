import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  Button,
  ListLayout,
  ToggleButton,
  ToggleButtonGroup,
  Tree,
  TreeItem,
  TreeItemContent,
  useDragAndDrop,
  Virtualizer,
} from "react-aria-components";
import { Banner } from "../components/Banner";
import { IconButton } from "../components/Button";
import { Icon } from "../components/Icon";
import { Menu, MenuItem, MenuLine } from "../components/Menu";
import {
  canMoveTo,
  folderToMove,
  itemToMove,
  type Level,
  type Movable,
  pathTo,
  treeOf,
} from "../features/folders/tree";
import { KindIcon } from "../features/items/KindIcon";
import { kindWords, projectKinds } from "../features/items/kindWords";
import { errorWords } from "../features/words";
import type { CommandError } from "../ipc/types/CommandError";
import type { Folder } from "../ipc/types/Folder";
import type { ItemKind } from "../ipc/types/ItemKind";
import type { ItemSummary } from "../ipc/types/ItemSummary";
import styles from "./Contents.module.css";
import type { FolderTask } from "./FolderDialogs";
import { type Listed, listId } from "./lists";
import { SCRATCHES } from "./openRows";
import { rowType } from "./useRefusedDrops";

const HOME = "home";
const ROW_HEIGHT = 26;

export interface ContentsProps {
  /** Whether they are the contents of a project, or else of the workspace itself. */
  readonly isOfProject: boolean;
  /** What the open project holds, or the workspace outside its projects. Nothing until both are read. */
  readonly items?: readonly ItemSummary[];
  readonly folders?: readonly Folder[];
  /** The id of the item or of the list on screen, or nothing for the home page. */
  readonly openId?: string;
  /** The ids of the folders that are open. */
  readonly openRows: ReadonlySet<string>;
  readonly onOpenRows: (ids: ReadonlySet<string>) => void;
  /** Opens folders beside the ones that are open. */
  readonly onReveal: (ids: readonly string[]) => void;
  /** What cannot be created now, because the list it goes into is not read. */
  readonly blocked: readonly Listed[];
  /** Why the folders are not here. */
  readonly error: CommandError | null;
  /** Reads the folders again. */
  readonly onRetry: () => void;
  readonly onHome: () => void;
  /** Goes to an item, or to the page with all of a kind. */
  readonly onOpen: (id: string) => void;
  /** Creates a plan or a note in what is open, in a folder of it, and a scratch or a project in the workspace. */
  readonly onCreate: (what: Listed, folder?: Folder) => void;
  readonly onTask: (task: FolderTask) => void;
  readonly onMove: (what: Movable, to: string | null) => void;
  readonly onDelete: (item: ItemSummary) => void;
  readonly onHide: () => void;
}

/**
 * What is in the open project, or in the workspace itself, in the folders that people made: one Tab stop, in which the
 * arrow keys move and Return goes to a row. It has every item, because a person looks for one where they put it, and
 * draws the rows in sight alone. It never lists the projects, because there can be hundreds of them.
 */
export function Contents({
  isOfProject,
  items,
  folders,
  openId,
  openRows,
  onOpenRows,
  onReveal,
  blocked,
  error,
  onRetry,
  onHome,
  onOpen,
  onCreate,
  onTask,
  onMove,
  onDelete,
  onHide,
}: ContentsProps) {
  const [chosenKind, setKind] = useState<ItemKind>();
  // What is folded among the few that a filter leaves, which are all open at first.
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const [menuOf, setMenuOf] = useState<string>();
  const dragged = useRef<Movable>(undefined);

  const own = items?.filter(({ kind }) => kind !== "scratch") ?? [];
  const scratches = items?.filter(({ kind }) => kind === "scratch") ?? [];
  const canFilter =
    isOfProject &&
    projectKinds.every((kind) => own.some((item) => item.kind === kind));
  const kind = canFilter ? chosenKind : undefined;
  const tree = folders && items && treeOf(folders, own, kind);
  const folderIds = [...(folders ?? []).map(({ id }) => id), SCRATCHES];
  const isFolder = (id: string) => folderIds.includes(id);
  const isOpen = (id: string) => (kind ? !folded.has(id) : openRows.has(id));
  const setOpen = (ids: ReadonlySet<string>) => {
    if (kind) setFolded(new Set(folderIds.filter((id) => !ids.has(id))));
    // The ids of folders that are gone are kept no longer.
    else onOpenRows(new Set(folderIds.filter((id) => ids.has(id))));
  };

  // The item on screen is always in sight here once it is opened or moved. The person can fold its folder after that.
  const item = own.find(({ id }) => id === openId);
  const way = pathTo(folders ?? [], item?.folderId)
    .map(({ id }) => id)
    .join(" ");
  const itemId = item?.id;
  useEffect(() => {
    if (itemId && way) onReveal(way.split(" "));
  }, [itemId, way, onReveal]);

  /** Where a drop on a row leads to: a folder, or the top level on "Home". Nothing for any other row. */
  const placeAt = (key: unknown) =>
    key === HOME
      ? null
      : folders?.some(({ id }) => id === key)
        ? (key as string)
        : undefined;
  const drop = (to: string | null | undefined) => {
    if (dragged.current && to !== undefined) onMove(dragged.current, to);
  };
  const { dragAndDropHooks } = useDragAndDrop({
    getItems: (keys) => {
      const [key] = keys;
      const folder = folders?.find(({ id }) => id === key);
      const item = own.find(({ id }) => id === key);
      dragged.current = folder
        ? folderToMove(folder)
        : item && itemToMove(item);
      return dragged.current ? [{ [rowType]: dragged.current.name }] : [];
    },
    renderDragPreview: ([{ [rowType]: name }]) => (
      <div className={styles.preview}>{name}</div>
    ),
    acceptedDragTypes: [rowType],
    getDropOperation: (target) => {
      const to =
        target.type === "root"
          ? null
          : target.dropPosition === "on"
            ? placeAt(target.key)
            : undefined;
      const can =
        dragged.current &&
        to !== undefined &&
        canMoveTo(folders ?? [], dragged.current, to);
      return can ? "move" : "cancel";
    },
    onItemDrop: ({ target }) => drop(placeAt(target.key)),
    onRootDrop: () => drop(null),
  });

  const newItem = (kind: ItemKind, folder?: Folder) => (
    <MenuItem
      icon={<KindIcon kind={kind} />}
      name={`New ${kindWords[kind].one}`}
      isDisabled={blocked.includes(kind)}
      onAction={() => onCreate(kind, folder)}
    />
  );
  const newFolder = (parentId?: string) => (
    <MenuItem
      icon={<Icon name="folder-plus" />}
      name="New folder"
      isDisabled={!folders}
      onAction={() => onTask({ do: "create", parentId })}
    />
  );
  const moveTo = (what: Movable) => (
    <MenuItem
      icon={<Icon name="move" />}
      name="Move to…"
      isDisabled={
        what.from === null &&
        !folders?.some(({ id }) => canMoveTo(folders, what, id))
      }
      onAction={() => onTask({ do: "move", what })}
    />
  );

  return (
    <section aria-label="Contents" className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Contents</h2>
        <Menu label="New" trigger={<IconButton icon="plus" label="New" />}>
          {isOfProject && newItem("plan")}
          {newItem("note")}
          {newFolder()}
          <MenuLine />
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
      {canFilter && (
        <ToggleButtonGroup
          aria-label="Show"
          className={styles.filter}
          disallowEmptySelection
          selectedKeys={[kind ?? "all"]}
          onSelectionChange={(keys) => {
            setKind(projectKinds.find((kind) => keys.has(kind)));
            setFolded(new Set());
          }}
        >
          <ToggleButton id="all" className={styles.choice}>
            All
          </ToggleButton>
          {projectKinds.map((kind) => (
            <ToggleButton key={kind} id={kind} className={styles.choice}>
              <KindIcon kind={kind} />
              {kindWords[kind].many}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      )}
      {error && (
        <div className={styles.problem}>
          <Banner onRetry={onRetry}>{errorWords(error)}</Banner>
        </div>
      )}
      <div
        className={styles.rows}
        onDragStartCapture={(event) => {
          // Rover's own rows stay where they are.
          const row = (event.target as Element).closest("[role=row]");
          if (row?.hasAttribute("data-fixed")) event.preventDefault();
        }}
      >
        <Virtualizer
          layout={ListLayout}
          layoutOptions={{ rowSize: ROW_HEIGHT }}
        >
          <Tree
            aria-label="Contents"
            className={styles.tree}
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={[openId ?? HOME]}
            onSelectionChange={(keys) => {
              for (const key of keys) {
                const id = String(key);
                if (isFolder(id)) toggle(id);
                else if (id === HOME) onHome();
                else onOpen(id);
              }
            }}
            expandedKeys={folderIds.filter(isOpen)}
            onExpandedChange={(ids) => setOpen(new Set([...ids].map(String)))}
            dragAndDropHooks={dragAndDropHooks}
          >
            {fixedRow(HOME, "Home", <Icon name="home" />)}
            {!isOfProject &&
              fixedRow(listId("project"), "Projects", <Icon name="folder" />)}
            {tree && rowsOf(tree)}
            {scratches.length > 0 &&
              fixedRow(
                SCRATCHES,
                kindWords.scratch.many,
                <KindIcon kind="scratch" />,
                rowsOf(treeOf([], scratches)),
              )}
          </Tree>
        </Virtualizer>
      </div>
    </section>
  );

  /** A row of Rover's own, which is always there. */
  function fixedRow(
    id: string,
    name: string,
    icon: ReactNode,
    children?: ReactNode,
  ) {
    return (
      <TreeItem
        key={id}
        id={id}
        textValue={name}
        data-fixed
        className={styles.row}
      >
        <TreeItemContent>
          {children ? (
            <Chevron isOpen={isOpen(id)} />
          ) : (
            <span className={styles.chevron} />
          )}
          {icon}
          <span className={styles.name}>{name}</span>
        </TreeItemContent>
        {children}
      </TreeItem>
    );
  }

  function rowsOf(level: Level): ReactNode {
    return [
      ...level.folders.map((inner) => {
        const { folder } = inner;
        const { id, name } = folder;
        const hasRows = inner.folders.length + inner.items.length > 0;
        return (
          <TreeItem
            key={id}
            id={id}
            textValue={name}
            hasChildItems={hasRows}
            className={styles.row}
            onContextMenu={(event) => openMenu(event, id)}
          >
            <TreeItemContent>
              {hasRows ? (
                <Chevron isOpen={isOpen(id)} />
              ) : (
                <span className={styles.chevron} />
              )}
              <Icon name="folder" />
              <span className={styles.name}>{name}</span>
              {actions(
                id,
                name,
                <>
                  {isOfProject && newItem("plan", folder)}
                  {newItem("note", folder)}
                  {newFolder(id)}
                  <MenuLine />
                  <MenuItem
                    icon={<Icon name="pencil" />}
                    name="Rename"
                    onAction={() => onTask({ do: "rename", id })}
                  />
                  {moveTo(folderToMove(folder))}
                  <MenuItem
                    icon={<Icon name="trash" />}
                    name="Delete"
                    onAction={() => onTask({ do: "delete", id })}
                  />
                </>,
              )}
            </TreeItemContent>
            {rowsOf(inner)}
          </TreeItem>
        );
      }),
      ...level.items.map((item) => {
        const { id, kind, title } = item;
        const isScratch = kind === "scratch";
        return (
          <TreeItem
            key={id}
            id={id}
            textValue={title}
            data-fixed={isScratch || undefined}
            className={styles.row}
            onContextMenu={(event) => openMenu(event, id)}
          >
            <TreeItemContent>
              <span className={styles.chevron} />
              <KindIcon kind={kind} />
              <span className={styles.name}>{title}</span>
              {actions(
                id,
                title,
                <>
                  {!isScratch && moveTo(itemToMove(item))}
                  <MenuItem
                    icon={<Icon name="trash" />}
                    name="Delete"
                    onAction={() => onDelete(item)}
                  />
                </>,
                !isScratch,
              )}
            </TreeItemContent>
          </TreeItem>
        );
      }),
    ];
  }

  /** What stands at the end of a row for the pointer that is on it, and for the arrow keys. */
  function actions(id: string, name: string, menu: ReactNode, canDrag = true) {
    return (
      <span className={styles.actions} data-open={menuOf === id || undefined}>
        {canDrag && (
          <Button
            slot="drag"
            aria-label={`Drag ${name}`}
            className={`${styles.action} ${styles.grip}`}
          >
            <Icon name="grip" />
          </Button>
        )}
        <Menu
          label={`Actions for ${name}`}
          isOpen={menuOf === id}
          onOpenChange={(isOpen) => setMenuOf(isOpen ? id : undefined)}
          trigger={
            <Button
              aria-label={`Actions for ${name}`}
              className={styles.action}
            >
              <Icon name="more" />
            </Button>
          }
        >
          {menu}
        </Menu>
      </span>
    );
  }

  function openMenu(event: { preventDefault: () => void }, id: string) {
    event.preventDefault();
    setMenuOf(id);
  }

  function toggle(id: string) {
    const next = new Set(folderIds.filter(isOpen));
    if (!next.delete(id)) next.add(id);
    setOpen(next);
  }
}

function Chevron({ isOpen }: { readonly isOpen: boolean }) {
  return (
    <Button slot="chevron" className={styles.chevron}>
      <Icon name={isOpen ? "chevron-down" : "chevron-right"} />
    </Button>
  );
}
