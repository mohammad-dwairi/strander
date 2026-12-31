import type { FileOfPullRequest } from '@ipc/types/file-of-pull-request'

/** A file, or a folder with what is in it. */
export interface TreeRow {
  /** The way of the file, or that of the folder with a slash at its end, which no file has. */
  readonly id: string
  /** A folder with nothing but another one in it is in one row with that one. */
  readonly title: string
  readonly file?: FileOfPullRequest
  readonly rows: readonly TreeRow[]
}

const byTitle = (a: TreeRow, b: TreeRow) => a.title.localeCompare(b.title, undefined, { numeric: true })

const folderRow = (id: string, title: string, files: readonly FileOfPullRequest[]): TreeRow => {
  const rows = rowsIn(files, id)
  const [only] = rows
  return rows.length === 1 && !only.file ? { ...only, title: `${title}/${only.title}` } : { id, title, rows }
}

const rowsIn = (files: readonly FileOfPullRequest[], folder: string): readonly TreeRow[] => {
  const folders = new Map<string, FileOfPullRequest[]>()
  const own: TreeRow[] = []
  for (const file of files) {
    const rest = file.path.slice(folder.length)
    const end = rest.indexOf('/')
    const name = rest.slice(0, end)
    if (end < 0) {
      own.push({ id: file.path, title: rest, file, rows: [] })
    } else if (folders.has(name)) {
      folders.get(name)!.push(file)
    } else {
      folders.set(name, [file])
    }
  }
  const inner = [...folders].map(([name, files]) => folderRow(`${folder}${name}/`, name, files))
  return [...inner.sort(byTitle), ...own.sort(byTitle)]
}

/** The changed files in their folders, the folders first. */
export const treeOf = (files: readonly FileOfPullRequest[]) => rowsIn(files, '')

/** The files in the order in which they stand there. */
export const filesIn = (rows: readonly TreeRow[]): readonly FileOfPullRequest[] =>
  rows.flatMap(({ file, rows }) => (file ? [file] : filesIn(rows)))

/** The ids of all folders. */
export const foldersIn = (rows: readonly TreeRow[]): readonly string[] =>
  rows.flatMap(({ id, file, rows }) => (file ? [] : [id, ...foldersIn(rows)]))
