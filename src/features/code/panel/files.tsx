import {
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import {
  Button,
  ListLayout,
  Tree,
  TreeItem,
  TreeItemContent,
  Virtualizer,
} from "react-aria-components";
import { flushSync } from "react-dom";
import {
  Banner,
  ContextMenu,
  Icon,
  MenuItem,
  MenuLine,
} from "../../../components/controls";
import { actionIn } from "../../../components/keymap";
import { asksForMenu, belowRow, rowOf } from "../../../components/lists";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import {
  FileIcon,
  foldersTo,
  nameOf,
  outermost,
  useCodeFolders,
} from "../../../records/codebase";
import { type ChangeColour, namesColour } from "../../../records/git";
import { errorWords } from "../../../records/words";
import type { CodeTarget } from "../dialogs";
import type { CodePanelProps } from "./code-panel";
import styles from "./code-panel.module.css";
import { newCode } from "./new-code";
import { foldersIn, inSight, type Row, ROW_HEIGHT, rowsOf } from "./rows";

interface FilesProps {
  readonly codebase: CodebaseOfProject;
  readonly name: string;
  readonly colours: ReadonlyMap<string, ChangeColour>;
  /** The ways of what Git ignores. */
  readonly ignored?: readonly string[];
  readonly openPath?: string;
  readonly onOpen: (path: string) => void;
  readonly onCreate: CodePanelProps["onCreate"];
  readonly onRename: CodePanelProps["onRename"];
  readonly onDelete: CodePanelProps["onDelete"];
  readonly newEntry: CodePanelProps["newEntry"];
  readonly isAsking: boolean;
  readonly open: ReadonlySet<string>;
  readonly onOpenFolders: (
    change: (open: ReadonlySet<string>) => ReadonlySet<string>,
  ) => void;
  /** Changes when the open file is to come into sight. */
  readonly asked: number;
}

/** The files of a codebase as they are on the disk, in one Tab stop, of which the rows in sight alone are drawn. */
export function Files({
  codebase,
  name,
  colours,
  ignored,
  openPath,
  onOpen,
  onCreate,
  onRename,
  onDelete,
  newEntry,
  isAsking,
  open,
  onOpenFolders,
  asked,
}: FilesProps) {
  const { data, error, refetch } = useCodeFolders(codebase, [...open]);
  /** The menu that is open, and the way of the row it is about, which is empty for the codebase itself. */
  const [menu, setMenu] = useState<{
    readonly path: string;
    readonly at: { readonly x: number; readonly y: number };
  }>();
  /** The rows that the person selected, which begin anew with each file that comes on screen. */
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    new Set(openPath === undefined ? [] : [openPath]),
  );
  const [seen, setSeen] = useState({ openPath, asked, newEntry });
  if (openPath !== seen.openPath || asked !== seen.asked) {
    setSeen({ openPath, asked, newEntry });
    // A press on the row selected it already, and the next one with ⇧ goes from there.
    if (
      openPath === undefined ||
      selected.size !== 1 ||
      !selected.has(openPath)
    )
      setSelected(new Set(openPath === undefined ? [] : [openPath]));
  } else if (newEntry !== seen.newEntry) {
    setSeen({ openPath, asked, newEntry });
    if (newEntry) setSelected(new Set([newEntry.path]));
  }
  const list = useRef<HTMLDivElement>(null);
  /** The row that has the focus, and which one it is from the top. */
  const focused = useRef<{ path: string; at: number }>(undefined);
  /** The file to bring into sight, once its folders are read. */
  const wanted = useRef<string>(undefined);
  const rows = data ? rowsOf(data, open) : [];
  const isCut = data?.some(({ isCut }) => isCut);

  const showOpen = useEffectEvent(() => {
    if (openPath === undefined) return;
    wanted.current = openPath;
    const way = foldersTo(openPath);
    onOpenFolders((open) =>
      way.every((folder) => open.has(folder))
        ? open
        : new Set([...open, ...way]),
    );
  });
  useEffect(() => {
    if (newEntry) wanted.current = newEntry.path;
  }, [newEntry]);
  // The file on screen is always in sight here once it is opened. The person can fold its folder after that.
  useEffect(() => showOpen(), [openPath, asked]);
  // When the row with the focus is gone, what it became has it, or the one that stands there now. So the keys go on.
  useEffect(() => {
    const before = focused.current;
    // A question that is open has the focus, and gives it back when it closes.
    if (!before || !data || isAsking) return;
    const now = inSight(rows);
    const at = now.indexOf(before.path);
    if (at >= 0) return void (before.at = at);
    const next =
      now.find((path) => path === wanted.current) ??
      now[Math.min(before.at, now.length - 1)];
    focused.current = undefined;
    if (next === undefined) return;
    const goOn = () => {
      const { activeElement, body } = document;
      if (activeElement !== body && activeElement !== list.current) return;
      flushSync(() => setSelected(new Set([next])));
      list.current
        ?.querySelector<HTMLElement>(`[data-key="${CSS.escape(next)}"]`)
        ?.focus();
    };
    // It gives the focus back in the next frame, so the row takes it after that.
    requestAnimationFrame(() => requestAnimationFrame(goOn));
  });
  useEffect(() => {
    const box = list.current;
    if (!box || wanted.current === undefined) return;
    const at = inSight(rows).indexOf(wanted.current);
    if (at < 0) return;
    wanted.current = undefined;
    const top = at * ROW_HEIGHT;
    const isSeen =
      top >= box.scrollTop &&
      top + ROW_HEIGHT <= box.scrollTop + box.clientHeight;
    if (!isSeen) box.scrollTop = top - (box.clientHeight - ROW_HEIGHT) / 2;
  });

  const allIgnored = new Set(ignored);
  const folders = new Map(foldersIn(rows));
  // Each folder of a row is opened by itself: they come apart as soon as a file is put between them.
  const toggle = (path: string) =>
    onOpenFolders((open) => {
      const own = folders.get(path) ?? [path];
      return open.has(path)
        ? new Set([...open].filter((folder) => !own.includes(folder)))
        : new Set([...open, ...own]);
    });

  const onContextMenu = (event: MouseEvent) => {
    event.preventDefault();
    const row = rowOf(event.target);
    row?.element.focus({ preventScroll: true });
    if (row && !selected.has(row.id)) setSelected(new Set([row.id]));
    setMenu({
      path: row?.id ?? "",
      at: { x: event.clientX, y: event.clientY },
    });
  };
  const openRow = (path: string) =>
    folders.has(path) ? toggle(path) : onOpen(path);
  /** What is done to a row is done to all that are selected with it. */
  const targetsAt = (path: string): readonly CodeTarget[] => {
    // A row in a folder that was closed since is selected, but nobody sees it.
    const seen = inSight(rows).filter((path) => selected.has(path));
    return outermost(seen.length > 0 ? seen : [path]).map((path) => ({
      path,
      isFolder: folders.has(path),
    }));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const row = rowOf(event.target);
    if (!row) return;
    const action = actionIn("contents", event);
    const { altKey, ctrlKey, key, metaKey, shiftKey } = event;
    const isAlone = !(altKey || ctrlKey || metaKey || shiftKey);
    const isDeleted =
      action === "delete" ||
      (isAlone && (key === "Backspace" || key === "Delete"));
    if (asksForMenu(event)) {
      if (!selected.has(row.id)) setSelected(new Set([row.id]));
      setMenu({ path: row.id, at: belowRow(row.element) });
    } else if (isDeleted) onDelete(targetsAt(row.id));
    else if (action === "rename") {
      const targets = targetsAt(row.id);
      if (targets.length === 1) onRename(targets[0]);
    } else if (isAlone && key === "Enter") openRow(row.id);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  /** The folder that something new goes into: the one of the row, or the one that its file is in. */
  const folderAt = (path: string) =>
    folders.has(path) ? path : (foldersTo(path).at(-1) ?? "");

  return (
    <>
      {error && (
        <div className={styles.problem}>
          <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>
        </div>
      )}
      <div
        className={styles.rows}
        onContextMenu={onContextMenu}
        data-keys="contents"
        onKeyDownCapture={onKeyDown}
        // On a Mac, a press with the Control key asks for the menu, and opens nothing.
        onPointerDownCapture={(event) => {
          if (event.ctrlKey) event.stopPropagation();
        }}
        // A press alone opens the row. With ⌘ or ⇧ it only selects.
        onClickCapture={(event) => {
          const { altKey, ctrlKey, metaKey, shiftKey, target } = event;
          if (altKey || ctrlKey || metaKey || shiftKey) return;
          const row = rowOf(target);
          if (row && !(target as Element).closest("button")) openRow(row.id);
        }}
        onFocusCapture={({ target }) => {
          const path = rowOf(target)?.id;
          if (path === undefined) return;
          const at = inSight(rows).indexOf(path);
          // A row that is about to go can get the focus back once more. It is known where that one stood.
          focused.current = {
            path,
            at: at < 0 ? (focused.current?.at ?? 0) : at,
          };
        }}
        onBlurCapture={({ currentTarget, relatedTarget }) => {
          // The list itself takes the focus when a row goes, and a menu and a dialog give it back. Another view keeps it.
          if (
            relatedTarget &&
            !currentTarget.contains(relatedTarget) &&
            !relatedTarget.closest("[role=dialog], [role=menu]")
          )
            focused.current = undefined;
        }}
      >
        <Virtualizer
          layout={ListLayout}
          layoutOptions={{ rowSize: ROW_HEIGHT }}
        >
          <Tree
            ref={list}
            aria-label={`Files of ${name}`}
            className={styles.tree}
            selectionMode="multiple"
            selectionBehavior="replace"
            selectedKeys={selected}
            onSelectionChange={(keys) =>
              // The set of a selection also knows where it began, so it is kept as it is.
              setSelected(
                keys === "all"
                  ? new Set(inSight(rows))
                  : (keys as ReadonlySet<string>),
              )
            }
            expandedKeys={open}
            onExpandedChange={(keys) => {
              const next = new Set([...keys].map(String));
              for (const path of folders.keys())
                if (next.has(path) !== open.has(path)) toggle(path);
            }}
          >
            {rows.map(drawRow)}
          </Tree>
        </Virtualizer>
      </div>
      {menu && (
        <ContextMenu
          label={`Actions for ${menu.path ? nameOf(menu.path) : name}`}
          at={menu.at}
          onClose={() => setMenu(undefined)}
        >
          {newCode(folderAt(menu.path), onCreate)}
          {menu.path && ofRows(targetsAt(menu.path))}
        </ContextMenu>
      )}
      {isCut && (
        <p className={styles.cut}>
          A folder has more than 5,000 files. Not all of them are here.
        </p>
      )}
    </>
  );

  function ofRows(targets: readonly CodeTarget[]) {
    return (
      <>
        <MenuLine />
        {targets.length === 1 && (
          <MenuItem
            icon={<Icon name="pencil" />}
            name="Rename…"
            keysOf="rename"
            onAction={() => onRename(targets[0])}
          />
        )}
        <MenuItem
          icon={<Icon name="trash" />}
          name={
            targets.length === 1 ? "Delete…" : `Delete ${targets.length} items…`
          }
          keysOf="delete"
          onAction={() => onDelete(targets)}
        />
      </>
    );
  }

  function drawRow({ path, title, isFolder, rows }: Row) {
    const isOpen = open.has(path);
    return (
      <TreeItem
        key={path}
        id={path}
        textValue={title}
        hasChildItems={isFolder}
        data-menu={menu?.path === path || undefined}
        className={styles.row}
      >
        <TreeItemContent>
          {isFolder ? (
            <Button slot="chevron" className={styles.chevron}>
              <Icon name={isOpen ? "chevron-down" : "chevron-right"} />
            </Button>
          ) : (
            <span className={styles.chevron} />
          )}
          <FileIcon name={nameOf(path)} isFolder={isFolder} isOpen={isOpen} />
          <span
            className={styles.name}
            data-change={namesColour(colours, allIgnored, path)}
          >
            {title}
          </span>
        </TreeItemContent>
        {rows.map(drawRow)}
      </TreeItem>
    );
  }
}
