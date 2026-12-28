import {
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import {
  Button,
  ListLayout,
  Tree,
  TreeItem,
  TreeItemContent,
  Virtualizer,
} from "react-aria-components";
import { Banner } from "../../components/Banner";
import { Button as TextButton, IconButton } from "../../components/Button";
import { Buttons } from "../../components/Buttons";
import { Icon } from "../../components/Icon";
import { ContextMenu, Menu, MenuItem, MenuLine } from "../../components/Menu";
import { actionIn } from "../../components/keymap/keymap";
import { asksForMenu, belowRow, rowOf } from "../../components/treeRow";
import type { Codebase } from "../../ipc/types/Codebase";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { CodeFolder } from "../../ipc/types/CodeFolder";
import type { CommandError } from "../../ipc/types/CommandError";
import { errorWords } from "../words";
import styles from "./CodePanel.module.css";
import { type ChangeColour, coloursOf, namesColour } from "../git/changes";
import { GitBar, type PullRequestOffer } from "../git/GitBar";
import { GitError } from "../git/GitProblem";
import { useGitState } from "../git/queries";
import type { CodeFiles } from "./codeFiles";
import type { CodeTarget, NewCodePlace } from "./CodeDialogs";
import { FileIcon } from "./FileIcon";
import { codebaseName, foldersTo, nameOf, outermost } from "./places";
import { useCodeFolders } from "./queries";

const ROW_HEIGHT = 24;
const NONE: ReadonlySet<string> = new Set();

export interface CodePanelProps {
  readonly workspaceId: string;
  readonly projectId: string;
  /** Nothing until they are read. */
  readonly codebases?: readonly Codebase[];
  readonly error: CommandError | null;
  readonly onRetry: () => void;
  /** The one that is open. */
  readonly codebase?: Codebase;
  readonly onCodebase: (id: string) => void;
  /** Opens one in another window too. */
  readonly onOpenWindow: (id: string) => void;
  /** The way of the file on screen, when it is of this codebase. */
  readonly openPath?: string;
  readonly onOpen: (path: string) => void;
  /** Asks for the name of a new file or folder. */
  readonly onCreate: (place: NewCodePlace) => void;
  /** Asks for another name. */
  readonly onRename: (target: CodeTarget) => void;
  /** Asks before files and folders go to the Trash. */
  readonly onDelete: (targets: readonly CodeTarget[]) => void;
  /** The folder that was created last, or what got its name last, which comes into sight and is selected. */
  readonly newEntry?: { readonly path: string };
  /** Whether the person is asked about a row, over the window. */
  readonly isAsking: boolean;
  /** The ways of the folders that are open in each codebase. */
  readonly openFolders: Readonly<Record<string, ReadonlySet<string>>>;
  readonly onOpenFolders: (
    codebaseId: string,
    change: (open: ReadonlySet<string>) => ReadonlySet<string>,
  ) => void;
  readonly onLink: () => void;
  readonly onUnlink: (codebase: Codebase) => void;
  readonly files: CodeFiles;
  /** Shows what was changed since the last commit. */
  readonly onCommit: () => void;
  /** Opens the search for a text. */
  readonly onFind: () => void;
  readonly pulls?: PullRequestOffer;
  readonly onHide: () => void;
}

/** The codebases of a project, one at a time, and the files of the open one. */
export function CodePanel({
  workspaceId,
  projectId,
  codebases,
  error,
  onRetry,
  codebase,
  onCodebase,
  onOpenWindow,
  openPath,
  onOpen,
  onCreate,
  onRename,
  onDelete,
  newEntry,
  isAsking,
  openFolders,
  onOpenFolders,
  onLink,
  onUnlink,
  files,
  onCommit,
  onFind,
  pulls,
  onHide,
}: CodePanelProps) {
  /** Counts how often the person asked for the open file. */
  const [asked, setAsked] = useState(0);
  const place = codebase && { workspaceId, projectId, id: codebase.id };
  const git = useGitState(place);
  return (
    <section aria-label="Code" className={styles.panel}>
      <header className={styles.header}>
        {codebase ? (
          <Menu
            label="Codebases"
            trigger={
              <Button className={styles.picker}>
                <span className={styles.name}>{codebaseName(codebase)}</span>
                <Icon name="chevron-down" />
              </Button>
            }
          >
            {codebases?.map((one) => (
              <MenuItem
                key={one.id}
                id={one.id}
                icon={<Icon name="code" />}
                name={codebaseName(one)}
                isCurrent={one === codebase}
                onAction={() => onCodebase(one.id)}
              />
            ))}
            <MenuLine />
            <MenuItem
              icon={<Icon name="open" />}
              name={`Open “${codebaseName(codebase)}” in new window`}
              onAction={() => onOpenWindow(codebase.id)}
            />
            <MenuItem
              icon={<Icon name="link" />}
              name="Link a codebase…"
              onAction={onLink}
            />
            <MenuItem
              icon={<Icon name="link-off" />}
              name={`Unlink “${codebaseName(codebase)}”…`}
              onAction={() => onUnlink(codebase)}
            />
          </Menu>
        ) : (
          <h2 className={styles.title}>Code</h2>
        )}
        {codebase && (
          <>
            <Menu
              label="New"
              trigger={<IconButton icon="plus" label="New file or folder" />}
            >
              {newCode("", onCreate)}
            </Menu>
            <IconButton
              icon="find"
              label="Find text in the code"
              keysOf="findInCode"
              onPress={onFind}
            />
            <IconButton
              icon="target"
              label="Show the open file"
              isDisabled={openPath === undefined}
              onPress={() => setAsked(asked + 1)}
            />
            <IconButton
              icon="collapse"
              label="Collapse all"
              onPress={() => onOpenFolders(codebase.id, () => NONE)}
            />
          </>
        )}
        <IconButton icon="minus" label="Hide code" onPress={onHide} />
      </header>
      {error && (
        <div className={styles.problem}>
          <Banner onRetry={onRetry}>{errorWords(error)}</Banner>
        </div>
      )}
      {codebases?.length === 0 && (
        <div className={styles.nothing}>
          <p>
            Link the folder of your code to read and change it beside your plans
            and documents.
          </p>
          <Buttons>
            <TextButton kind="primary" onPress={onLink}>
              Link a codebase…
            </TextButton>
          </Buttons>
        </div>
      )}
      {place && git.data && (
        <GitBar
          key={`git-${place.id}`}
          codebase={place}
          state={git.data}
          files={files}
          onCommit={onCommit}
          pulls={pulls}
        />
      )}
      {git.error && error === null && (
        <div className={styles.problem}>
          <GitError error={git.error} />
        </div>
      )}
      {codebase && place && (
        <Files
          key={codebase.id}
          codebase={place}
          colours={coloursOf(git.data?.changes)}
          ignored={git.data?.ignored}
          name={codebaseName(codebase)}
          openPath={openPath}
          onOpen={onOpen}
          onCreate={onCreate}
          onRename={onRename}
          onDelete={onDelete}
          newEntry={newEntry}
          isAsking={isAsking}
          open={openFolders[codebase.id] ?? NONE}
          onOpenFolders={(change) => onOpenFolders(codebase.id, change)}
          asked={asked}
        />
      )}
    </section>
  );
}

/** What can be created in a folder of a codebase, as items of a menu. */
const newCode = (folder: string, onCreate: CodePanelProps["onCreate"]) => (
  <>
    <MenuItem
      icon={<Icon name="document" />}
      name="New file…"
      onAction={() => onCreate({ folder, isFolder: false })}
    />
    <MenuItem
      icon={<Icon name="folder-plus" />}
      name="New folder…"
      onAction={() => onCreate({ folder, isFolder: true })}
    />
  </>
);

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

interface Row {
  readonly path: string;
  /** What the row says. A folder with nothing but another one in it is in one row with that one. */
  readonly title: string;
  readonly isFolder: boolean;
  /** The ways of the folders that it stands for, the outermost first. */
  readonly folders: readonly string[];
  /** What is in an open folder. */
  readonly rows: readonly Row[];
}

/** The files of a codebase as they are on the disk, in one Tab stop, of which the rows in sight alone are drawn. */
function Files({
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

/** The rows of the tree: every open folder that is read, in the folder that it is in. */
function rowsOf(
  folders: readonly CodeFolder[],
  open: ReadonlySet<string>,
): readonly Row[] {
  const byPath = new Map(folders.map((folder) => [folder.path, folder]));
  const within = (path: string): readonly Row[] =>
    byPath.get(path)?.entries.map(({ name, isFolder, isPackage }) => {
      const own = path ? `${path}/${name}` : name;
      return {
        path: own,
        title: isPackage ? name.replaceAll("/", ".") : name,
        folders: isFolder
          ? foldersTo(`${own}/`).slice(path ? path.split("/").length : 0)
          : [],
        isFolder,
        rows: isFolder && open.has(own) ? within(own) : [],
      };
    }) ?? [];
  return within("");
}

const inSight = (rows: readonly Row[]): readonly string[] =>
  rows.flatMap((row) => [row.path, ...inSight(row.rows)]);

/** The rows of folders by their ways, each with the folders that it stands for. */
const foldersIn = (
  rows: readonly Row[],
): readonly (readonly [string, readonly string[]])[] =>
  rows.flatMap((row) =>
    row.isFolder
      ? [[row.path, row.folders] as const, ...foldersIn(row.rows)]
      : [],
  );
