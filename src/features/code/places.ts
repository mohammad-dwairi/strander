import type { Codebase } from "../../ipc/types/Codebase";

/** A file or a folder of a codebase: the way to it, from the folder of the codebase. */
export interface CodePlace {
  readonly codebaseId: string;
  readonly path: string;
}

const PREFIX = "code:";
const CHANGES = "changes:";
const COMMIT = /^commit:([0-9a-f]+):/;
const WORKTREE = /^worktree:([0-9a-f]+):([^:]*):/;

/** The id of the tab of a file. No item has it, because theirs are UUIDs. */
export const codeTabId = ({ codebaseId, path }: CodePlace) =>
  `${PREFIX}${codebaseId}/${path}`;

/** The id of the tab that shows what was changed in a file. */
export const changesTabId = (place: CodePlace) => CHANGES + codeTabId(place);

/** The id of the tab that shows what a commit changed in a file. */
export const commitTabId = (place: CodePlace, commit: string) =>
  `commit:${commit}:${codeTabId(place)}`;

/** A worktree of the repository in a codebase, by its id and the name of its folder. */
export interface PlaceOfWorktree {
  readonly id: string;
  readonly name: string;
}

/** The id of the tab that shows what was changed in a file of a worktree. */
export const worktreeTabId = (
  place: CodePlace,
  { id, name }: PlaceOfWorktree,
) => `worktree:${id}:${encodeURIComponent(name)}:${codeTabId(place)}`;

export interface CodeTab extends CodePlace {
  /** Whether it shows what was changed in the file since the last commit, and not the file itself. */
  readonly isChanges: boolean;
  /** The hash of the commit, when it shows what that one changed in the file. */
  readonly commit?: string;
  /** The worktree, when it shows what was changed in the file there. */
  readonly worktree?: PlaceOfWorktree;
}

/** Whether a tab has the file itself, which is written there, and not what was changed in it. */
export const isPlainFile = ({ isChanges, commit, worktree }: CodeTab) =>
  !isChanges && !commit && !worktree;

/** The file whose tab has that id, or nothing for a tab of anything else. */
export function codeTabAt(id?: string): CodeTab | undefined {
  const isChanges = id?.startsWith(CHANGES) ?? false;
  const [start, commit] = (id && COMMIT.exec(id)) || [];
  const [first, worktree, name] = (id && WORKTREE.exec(id)) || [];
  const own = id?.slice(
    isChanges ? CHANGES.length : ((start ?? first)?.length ?? 0),
  );
  if (!own?.startsWith(PREFIX)) return undefined;
  const slash = own.indexOf("/");
  return {
    codebaseId: own.slice(PREFIX.length, slash),
    path: own.slice(slash + 1),
    isChanges,
    ...(commit && { commit }),
    ...(worktree && {
      worktree: { id: worktree, name: decodeURIComponent(name!) },
    }),
  };
}

export const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** The name of a codebase, which is that of its folder. */
export const codebaseName = ({ folder }: Codebase) => nameOf(folder);

/** The folders that lead to a file, the outermost first. */
export const foldersTo = (path: string) =>
  path
    .split("/")
    .slice(0, -1)
    .map((_, depth, steps) => steps.slice(0, depth + 1).join("/"));

/** What the tab of a file says: its name, and the folder too beside another one of that name in its codebase. */
export function codeTitle(path: string, open: readonly string[]) {
  const name = nameOf(path);
  const isAlone = open.every(
    (other) => other === path || nameOf(other) !== name,
  );
  const folder = foldersTo(path).at(-1);
  return isAlone || !folder ? name : `${name} (${nameOf(folder)})`;
}
