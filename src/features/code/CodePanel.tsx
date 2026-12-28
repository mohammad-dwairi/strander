import { useEffect, useEffectEvent, useRef, useState } from "react";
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
import { Menu, MenuItem, MenuLine } from "../../components/Menu";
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
import { FileIcon } from "./FileIcon";
import { codebaseName, foldersTo, nameOf } from "./places";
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
          open={openFolders[codebase.id] ?? NONE}
          onOpenFolders={(change) => onOpenFolders(codebase.id, change)}
          asked={asked}
        />
      )}
    </section>
  );
}

interface FilesProps {
  readonly codebase: CodebaseOfProject;
  readonly name: string;
  readonly colours: ReadonlyMap<string, ChangeColour>;
  /** The ways of what Git ignores. */
  readonly ignored?: readonly string[];
  readonly openPath?: string;
  readonly onOpen: (path: string) => void;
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
  open,
  onOpenFolders,
  asked,
}: FilesProps) {
  const { data, error, refetch } = useCodeFolders(codebase, [...open]);
  const list = useRef<HTMLDivElement>(null);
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
  // The file on screen is always in sight here once it is opened. The person can fold its folder after that.
  useEffect(() => showOpen(), [openPath, asked]);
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

  return (
    <>
      {error && (
        <div className={styles.problem}>
          <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>
        </div>
      )}
      <div className={styles.rows}>
        <Virtualizer
          layout={ListLayout}
          layoutOptions={{ rowSize: ROW_HEIGHT }}
        >
          <Tree
            ref={list}
            aria-label={`Files of ${name}`}
            className={styles.tree}
            selectionMode="single"
            selectedKeys={openPath === undefined ? [] : [openPath]}
            disallowEmptySelection={openPath !== undefined}
            onSelectionChange={(keys) => {
              for (const key of keys) {
                const path = String(key);
                if (folders.has(path)) toggle(path);
                else onOpen(path);
              }
            }}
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
      {isCut && (
        <p className={styles.cut}>
          A folder has more than 5,000 files. Not all of them are here.
        </p>
      )}
    </>
  );

  function drawRow({ path, title, isFolder, rows }: Row) {
    const isOpen = open.has(path);
    return (
      <TreeItem
        key={path}
        id={path}
        textValue={title}
        hasChildItems={isFolder}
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
