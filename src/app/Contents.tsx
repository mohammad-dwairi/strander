import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Button,
  ToggleButton,
  ToggleButtonGroup,
  Tree,
  TreeItem,
  TreeItemContent,
  Virtualizer,
} from "react-aria-components";
import { Banner } from "../components/Banner";
import { IconButton } from "../components/Button";
import { Icon } from "../components/Icon";
import { Menu, MenuItem, MenuLine, MenuSection } from "../components/Menu";
import {
  type Movable,
  pathTo,
  type Row,
  type Spot,
  treeOf,
} from "../features/folders/tree";
import { AgentHere } from "../features/agents/AgentWork";
import { KindIcon } from "../features/items/KindIcon";
import { kindWords, projectKinds } from "../features/items/kindWords";
import { actionIn } from "../components/keymap/keymap";
import { errorWords } from "../features/words";
import type { CommandError } from "../ipc/types/CommandError";
import type { Folder } from "../ipc/types/Folder";
import type { ItemKind } from "../ipc/types/ItemKind";
import type { ItemSummary } from "../ipc/types/ItemSummary";
import type { Workspace } from "../ipc/types/Workspace";
import styles from "./Contents.module.css";
import {
  type ContentsActions,
  ContentsMenu,
  type MenuTarget,
  newItems,
  newScratch,
} from "./ContentsMenu";
import type { Listed } from "./lists";
import { SCRATCHES } from "./openRows";
import { ROW_HEIGHT, RowLayout } from "./RowLayout";
import { useRowDrag } from "./useRowDrag";

const HOME = "home";
/** The rows above what a person made. */
const FIRST = [HOME];
const NONE: readonly never[] = [];

export interface ContentsProps extends ContentsActions {
  readonly workspace: Workspace;
  /** The name of the project that they are the contents of, or nothing for the workspace itself. */
  readonly projectName?: string;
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
  readonly onMove: (what: Movable, spot: Spot) => void;
  readonly onHide: () => void;
  /** Whether the menu of what can be created is open, which a key opens too. */
  readonly isNewOpen: boolean;
  readonly onNewOpen: (isOpen: boolean) => void;
  /** Asks for an announcement on the home page of what is open. */
  readonly onAnnounce: () => void;
  /** Asks for a reminder. */
  readonly onRemind: () => void;
}

/** A menu that is open, and the row it is about. */
interface OpenMenu {
  readonly id?: string;
  readonly at: { readonly x: number; readonly y: number };
}

/**
 * What is in the open project, or in the workspace itself, in the folders that people made: one Tab stop, in which the
 * arrow keys move and Return goes to a row. It has every item, because a person looks for one where they put it, and
 * draws the rows in sight alone.
 */
export function Contents({
  workspace,
  projectName,
  items = NONE,
  folders,
  openId,
  openRows,
  onOpenRows,
  onReveal,
  blocked,
  error,
  onRetry,
  onHome,
  onMove,
  onHide,
  isNewOpen,
  onNewOpen,
  onAnnounce,
  onRemind,
  ...on
}: ContentsProps) {
  const { onOpen, onTask, onItem } = on;
  const [chosenKind, setKind] = useState<ItemKind>();
  // What is folded among the few that a filter leaves, which are all open at first.
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const [menu, setMenu] = useState<OpenMenu>();
  const list = useRef<HTMLDivElement>(null);
  /** The row to bring into sight, once its folders are open. */
  const wanted = useRef<string>(undefined);

  const own = items.filter(({ kind }) => kind !== "scratch");
  const scratches = items.filter(({ kind }) => kind === "scratch");
  const kinds = projectKinds.filter((kind) =>
    own.some((item) => item.kind === kind),
  );
  const isOfProject = projectName !== undefined;
  const canFilter = isOfProject && kinds.length > 1;
  const kind =
    canFilter && chosenKind && kinds.includes(chosenKind)
      ? chosenKind
      : undefined;
  const rows = folders ? treeOf(folders, own, kind) : NONE;
  const scratchRows = treeOf([], scratches);
  const folderIds = [...(folders ?? []).map(({ id }) => id), SCRATCHES];
  const isFolder = (id: string) => folderIds.includes(id);
  const isOpen = (id: string) => (kind ? !folded.has(id) : openRows.has(id));
  const setOpen = (ids: ReadonlySet<string>) => {
    if (kind) setFolded(new Set(folderIds.filter((id) => !ids.has(id))));
    // The ids of folders that are gone are kept no longer.
    else onOpenRows(new Set(folderIds.filter((id) => ids.has(id))));
  };
  const setOpenIn = (some: readonly string[], isOpening: boolean) => {
    const others = folderIds.filter((id) => isOpen(id) && !some.includes(id));
    setOpen(new Set(isOpening ? [...others, ...some] : others));
  };
  const dragAndDropHooks = useRowDrag({
    folders: folders ?? NONE,
    items,
    first: FIRST,
    onMove,
  });

  // The item on screen is always in sight here once it is opened or moved. The person can fold its folder after that.
  const item = items.find(({ id }) => id === openId);
  const way =
    item?.kind === "scratch"
      ? SCRATCHES
      : pathTo(folders ?? [], item?.folderId)
          .map(({ id }) => id)
          .join(" ");
  const itemId = item?.id;
  useEffect(() => {
    if (!itemId) return;
    wanted.current = itemId;
    if (way) onReveal(way.split(" "));
  }, [itemId, way, onReveal]);

  /** The rows that are not in a folded folder, from the top. */
  const inSight = (rows: readonly Row[]): readonly string[] =>
    rows.flatMap((row) => [
      row.id,
      ...(row.folder && isOpen(row.id) ? inSight(row.rows) : []),
    ]);
  const scrollToWanted = () => {
    const box = list.current;
    if (!box || !wanted.current) return;
    const at = [
      ...FIRST,
      ...inSight(rows),
      ...(scratchRows.length > 0 ? [SCRATCHES] : []),
      ...(isOpen(SCRATCHES) ? inSight(scratchRows) : []),
    ].indexOf(wanted.current);
    if (at < 0) return;
    wanted.current = undefined;
    const top = at * ROW_HEIGHT;
    const isSeen =
      top >= box.scrollTop &&
      top + ROW_HEIGHT <= box.scrollTop + box.clientHeight;
    if (!isSeen) box.scrollTop = top - (box.clientHeight - ROW_HEIGHT) / 2;
  };
  useEffect(scrollToWanted);
  const showOpenItem = () => {
    wanted.current = itemId;
    if (item && kind && item.kind !== kind) setKind(undefined);
    if (way && kind) setFolded(new Set());
    if (way) onReveal(way.split(" "));
    scrollToWanted();
  };

  const targetOf = (id?: string): MenuTarget | undefined => {
    if (id === undefined || id === HOME) return "all";
    if (id === SCRATCHES) return "scratches";
    const folder = folders?.find((one) => one.id === id);
    if (folder) return { folder };
    const item = items.find((one) => one.id === id);
    return item && { item };
  };
  /** What "Expand all" and "Collapse all" of a menu are about: the folder and all in it, or everything. */
  const foldersOf = (target: MenuTarget) => {
    if (target === "all") return folderIds;
    if (target === "scratches" || "item" in target) return [];
    const { id } = target.folder;
    return (folders ?? NONE)
      .filter((one) => pathTo(folders ?? [], one.id).some((up) => up.id === id))
      .map((one) => one.id);
  };
  const target = menu && targetOf(menu.id);
  const menuFolders = target ? foldersOf(target) : NONE;

  const onContextMenu = (event: MouseEvent) => {
    event.preventDefault();
    const row = rowOf(event.target);
    if (row === undefined || targetOf(row.id)) {
      row?.element.focus({ preventScroll: true });
      setMenu({ id: row?.id, at: { x: event.clientX, y: event.clientY } });
    }
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const row = rowOf(event.target);
    const target = row && targetOf(row.id);
    if (!row || !target) return;
    const task = taskOf(event);
    if (!task) return;
    const isDocument =
      typeof target !== "string" &&
      "item" in target &&
      target.item.kind === "document";
    if (task === "present" && !isDocument) return;
    if (task === "menu") {
      const { left, bottom } = row.element.getBoundingClientRect();
      setMenu({ id: row.id, at: { x: left + 24, y: bottom } });
    } else if (typeof target === "string") return;
    else if ("item" in target) onItem(task, target.item);
    else if (task === "rename" || task === "delete")
      onTask({ do: task, id: target.folder.id });
    event.preventDefault();
    event.stopPropagation();
  };

  const place = { folders, blocked, on };
  const name = isOfProject ? "Contents" : workspace.name;
  // Nobody else sees Personal itself, so there is nobody to announce something to.
  const isPersonalItself = workspace.isPersonal && !isOfProject;
  const ofPersonal = (
    <>
      {newScratch(place)}
      <MenuItem
        icon={<Icon name="clock" />}
        name="New reminder"
        onAction={onRemind}
      />
    </>
  );
  return (
    <section aria-label={name} className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>{name}</h2>
        <Menu
          label="New"
          isOpen={isNewOpen}
          onOpenChange={onNewOpen}
          trigger={<IconButton icon="plus" label="New" keysOf="new" />}
        >
          {isPersonalItself ? (
            <>
              {newItems(place, true)}
              <MenuLine />
              {ofPersonal}
            </>
          ) : (
            <>
              <MenuSection title={`In ${projectName ?? workspace.name}`}>
                {newItems(place, true)}
                <MenuItem
                  icon={<Icon name="announcement" />}
                  name="New announcement"
                  onAction={onAnnounce}
                />
              </MenuSection>
              <MenuLine />
              <MenuSection title="In Personal">{ofPersonal}</MenuSection>
            </>
          )}
        </Menu>
        <IconButton
          icon="target"
          label="Show the open item"
          isDisabled={!item}
          onPress={showOpenItem}
        />
        <IconButton
          icon="expand"
          label="Expand all"
          onPress={() => setOpen(new Set(folderIds))}
        />
        <IconButton
          icon="collapse"
          label="Collapse all"
          onPress={() => setOpen(new Set())}
        />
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
          {kinds.map((kind) => (
            <ToggleButton key={kind} id={kind} className={styles.choice}>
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
        data-keys="contents"
        onContextMenu={onContextMenu}
        onKeyDownCapture={onKeyDown}
        // On a Mac, a press with the Control key asks for the menu, and opens nothing.
        onPointerDownCapture={(event) => {
          if (event.ctrlKey) event.stopPropagation();
        }}
        onDragStartCapture={(event) => {
          // Strander's own rows stay where they are.
          const row = (event.target as Element).closest("[role=row]");
          if (row?.hasAttribute("data-fixed")) event.preventDefault();
        }}
      >
        <Virtualizer layout={RowLayout} layoutOptions={{ rowSize: ROW_HEIGHT }}>
          <Tree
            ref={list}
            aria-label={name}
            className={styles.tree}
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={[openId ?? HOME]}
            onSelectionChange={(keys) => {
              for (const key of keys) {
                const id = String(key);
                if (isFolder(id)) setOpenIn([id], !isOpen(id));
                else if (id === HOME) onHome();
                else onOpen(id);
              }
            }}
            expandedKeys={folderIds.filter(isOpen)}
            onExpandedChange={(ids) => setOpen(new Set([...ids].map(String)))}
            dragAndDropHooks={dragAndDropHooks}
          >
            {fixedRow(HOME, "Home", <Icon name="home" />)}
            {rows.map(drawRow)}
            {scratches.length > 0 &&
              fixedRow(
                SCRATCHES,
                kindWords.scratch.many,
                <KindIcon kind="scratch" />,
                scratchRows.map(drawRow),
              )}
          </Tree>
        </Virtualizer>
      </div>
      {menu && target && (
        <ContentsMenu
          {...place}
          target={target}
          at={menu.at}
          onFold={
            menuFolders.length > 0
              ? (isOpening) => setOpenIn(menuFolders, isOpening)
              : undefined
          }
          onClose={() => setMenu(undefined)}
        />
      )}
    </section>
  );

  /** A row of Strander's own, which is always there. */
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
        data-menu={menu?.id === id || undefined}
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

  function drawRow(row: Row): ReactNode {
    const { id } = row;
    const name = row.folder ? row.folder.name : row.item.title;
    const inner = row.folder ? row.rows : NONE;
    return (
      <TreeItem
        key={id}
        id={id}
        textValue={name}
        hasChildItems={inner.length > 0}
        data-menu={menu?.id === id || undefined}
        className={styles.row}
      >
        <TreeItemContent>
          {inner.length > 0 ? (
            <Chevron isOpen={isOpen(id)} />
          ) : (
            <span className={styles.chevron} />
          )}
          {row.folder ? (
            <Icon name="folder" />
          ) : (
            <KindIcon kind={row.item.kind} />
          )}
          <span className={styles.name}>{name}</span>
          {!row.folder && <AgentHere id={id} />}
          <span className={styles.actions}>
            <Button
              slot="drag"
              aria-label={`Drag ${name}`}
              className={`${styles.action} ${styles.grip}`}
            >
              <Icon name="grip" />
            </Button>
            <Button
              aria-label={`Actions for ${name}`}
              aria-haspopup="menu"
              className={styles.action}
              onPress={({ target }) => {
                const { left, bottom } = target.getBoundingClientRect();
                setMenu({ id, at: { x: left, y: bottom } });
              }}
            >
              <Icon name="more" />
            </Button>
          </span>
        </TreeItemContent>
        {inner.map(drawRow)}
      </TreeItem>
    );
  }
}

/** The row that something is in, with its id. Nothing for the space under the rows. */
function rowOf(target: EventTarget) {
  const element = (target as Element).closest<HTMLElement>("[data-key]");
  return element ? { element, id: element.dataset.key! } : undefined;
}

/** What a key does with the row that has the focus. */
function taskOf(event: KeyboardEvent) {
  const { key, shiftKey } = event;
  if (key === "ContextMenu" || (key === "F10" && shiftKey)) return "menu";
  const action = actionIn("contents", event);
  if (action === "duplicate") return "copy";
  if (
    action === "openBeside" ||
    action === "present" ||
    action === "rename" ||
    action === "delete"
  )
    return action;
}

function Chevron({ isOpen }: { readonly isOpen: boolean }) {
  return (
    <Button slot="chevron" className={styles.chevron}>
      <Icon name={isOpen ? "chevron-down" : "chevron-right"} />
    </Button>
  );
}
