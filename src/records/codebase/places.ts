import type { Codebase } from '@ipc/types/codebase'

/** A file or a folder of a codebase: the way to it, from the folder of the codebase. */
export interface CodePlace {
  readonly codebaseId: string
  readonly path: string
}

const PREFIX = 'code:'

const CHANGES = 'changes:'

const COMMIT = /^commit:([0-9a-f]+):/

const WORKTREE = /^worktree:([0-9a-f]+):([^:]*):/

/** A folder of the Mac that is linked to a project, whose files a text can lead to: a codebase or a linked folder. */
export interface FileRoot {
  readonly id: string
  readonly folder: string
  /** Whether it is a codebase. No Git is asked about any other folder. */
  readonly isCodebase: boolean
}

/** The id of the tab of a file. No item has it, because theirs are UUIDs. */
export const codeTabId = ({ codebaseId, path }: CodePlace) => `${PREFIX}${codebaseId}/${path}`

/** The id of the tab that shows what was changed in a file. */
export const changesTabId = (place: CodePlace) => CHANGES + codeTabId(place)

/** The id of the tab that shows what a commit changed in a file. */
export const commitTabId = (place: CodePlace, commit: string) => `commit:${commit}:${codeTabId(place)}`

/** A worktree of the repository in a codebase, by its id and the name of its folder. */
export interface PlaceOfWorktree {
  readonly id: string
  readonly name: string
}

/** The id of the tab that shows what was changed in a file of a worktree. */
export const worktreeTabId = (place: CodePlace, { id, name }: PlaceOfWorktree) =>
  `worktree:${id}:${encodeURIComponent(name)}:${codeTabId(place)}`

export interface CodeTab extends CodePlace {
  /** Whether it shows what was changed in the file since the last commit, and not the file itself. */
  readonly isChanges: boolean
  /** The hash of the commit, when it shows what that one changed in the file. */
  readonly commit?: string
  /** The worktree, when it shows what was changed in the file there. */
  readonly worktree?: PlaceOfWorktree
}

/** Whether a tab has the file itself, which is written there, and not what was changed in it. */
export const isPlainFile = ({ isChanges, commit, worktree }: CodeTab) => !isChanges && !commit && !worktree

/** What the id of a tab says before it names a file, and how long that is. */
const startOf = (id: string) => {
  if (id.startsWith(CHANGES)) {
    return { length: CHANGES.length, isChanges: true }
  }
  const [ofCommit, commit] = COMMIT.exec(id) ?? []
  if (ofCommit) {
    return { length: ofCommit.length, isChanges: false, commit }
  }
  const [ofWorktree, worktree, name] = WORKTREE.exec(id) ?? []
  return { length: ofWorktree?.length ?? 0, isChanges: false, worktree, name }
}

/** The file whose tab has that id, or nothing for a tab of anything else. */
export const codeTabAt = (id = ''): CodeTab | undefined => {
  const { length, isChanges, commit, worktree, name = '' } = startOf(id)
  const own = id.slice(length)
  if (!own.startsWith(PREFIX)) {
    return undefined
  }
  const slash = own.indexOf('/')
  return {
    codebaseId: own.slice(PREFIX.length, slash),
    path: own.slice(slash + 1),
    isChanges,
    ...(commit && { commit }),
    ...(worktree && {
      worktree: { id: worktree, name: decodeURIComponent(name) }
    })
  }
}

export const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1)

/** The name of a codebase, which is that of its folder. */
export const codebaseName = ({ folder }: Pick<Codebase, 'folder'>) => nameOf(folder)

/** The folders that lead to a file, the outermost first. */
export const foldersTo = (path: string) =>
  path
    .split('/')
    .slice(0, -1)
    .map((_, depth, steps) => steps.slice(0, depth + 1).join('/'))

/** What the tab of a file says: its name, and the folder too beside another one of that name in its codebase. */
export const codeTitle = (path: string, open: readonly string[]) => {
  const name = nameOf(path)
  const isAlone = open.every((other) => other === path || nameOf(other) !== name)
  const folder = foldersTo(path).at(-1)
  return isAlone || !folder ? name : `${name} (${nameOf(folder)})`
}

/** Whether a way is that of a file or a folder, or leads into it. */
export const isWithin = (path: string, entry: string) => path === entry || path.startsWith(`${entry}/`)

/** The same files and folders without those that are in another one of them. */
export const outermost = (paths: readonly string[]) => {
  const all = new Set(paths)
  return paths.filter((path) => !foldersTo(path).some((folder) => all.has(folder)))
}

/** The way that a file or a folder has under another name. */
export const renamedPath = (path: string, name: string) => path.slice(0, path.lastIndexOf('/') + 1) + name

/** Where a way leads once an entry on it, or at its end, has another way. */
export const movedPath = (path: string, from: string, to: string) =>
  isWithin(path, from) ? to + path.slice(from.length) : path

/**
 * The file as the disk has it now, whose tab has that id: what is written in it, or what was changed in it since the last
 * commit. A commit and a worktree have files of their own, which stay when this one goes.
 */
export const ownFileAt = (id: string | undefined, codebaseId: string) => {
  const tab = codeTabAt(id)
  return tab?.codebaseId === codebaseId && !tab.commit && !tab.worktree ? tab : undefined
}
