import type { CodeFolder } from "../../../ipc/types/code-folder";
import { foldersTo } from "../../../records/codebase";

export const ROW_HEIGHT = 24;

export const NONE: ReadonlySet<string> = new Set();

export interface Row {
  readonly path: string;
  /** What the row says. A folder with nothing but another one in it is in one row with that one. */
  readonly title: string;
  readonly isFolder: boolean;
  /** The ways of the folders that it stands for, the outermost first. */
  readonly folders: readonly string[];
  /** What is in an open folder. */
  readonly rows: readonly Row[];
}

/** The rows of the tree: every open folder that is read, in the folder that it is in. */
export function rowsOf(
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

export const inSight = (rows: readonly Row[]): readonly string[] =>
  rows.flatMap((row) => [row.path, ...inSight(row.rows)]);

/** The rows of folders by their ways, each with the folders that it stands for. */
export const foldersIn = (
  rows: readonly Row[],
): readonly (readonly [string, readonly string[]])[] =>
  rows.flatMap((row) =>
    row.isFolder
      ? [[row.path, row.folders] as const, ...foldersIn(row.rows)]
      : [],
  );
