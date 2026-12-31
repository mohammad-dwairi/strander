import type { Branch } from '@ipc/types/branch'
import type { GitState } from '@ipc/types/git-state'
import type { Worktree } from '@ipc/types/worktree'

/** What the person looks at in the Git of a codebase. It stays while the panel is hidden. */
export interface HistoryView {
  /** The branch whose commits are listed, or nothing for all of them. */
  readonly branch?: string
  /** What is typed to find a commit. */
  readonly find: string
  /** What is typed to find the commits of an author. */
  readonly author: string
  /** The hash of the commit whose details are shown. */
  readonly commit?: string
  /** Whether the worktrees are shown, and not the commits. */
  readonly hasWorktrees?: boolean
  /** The id of the worktree whose details are shown. */
  readonly worktree?: string
}

export const wholeHistory: HistoryView = { find: '', author: '' }

/** As much of a hash as people name a commit by. */
export const shortHash = (hash: string) => hash.slice(0, 7)

/** What is checked out in a worktree. */
export const headWords = ({ branch, commit }: Worktree) =>
  branch ?? (commit ? `HEAD at ${shortHash(commit.id)}` : 'No commit')

/** What is checked out in a codebase. */
export const checkedOutWords = (state?: GitState | null) =>
  state?.branch ?? (state?.head ? shortHash(state.head) : 'No branch')

/** The name of the remote that a branch goes to, at the start of a sentence too when nobody knows it. */
export const remoteOf = (upstream?: string | null) => upstream?.split('/')[0] ?? 'The remote'

export interface BranchGroup {
  readonly id: string
  readonly title: string
  readonly branches: readonly {
    readonly id: string
    /** The whole name, and what is left of it below the name of its remote. */
    readonly name: string
    readonly title: string
  }[]
}

/** The branches here and those of each remote, by their names, and the one that is checked out first. No id of a branch is that of a group. */
export const groupsOf = (branches: readonly Branch[], current?: string | null): BranchGroup[] => {
  const isCurrent = (id: string) => id === `local/${current}`
  const groups = new Map<string, BranchGroup['branches'][number][]>([['Local', []]])
  for (const { name, isRemote } of branches) {
    const remote = name.slice(0, name.indexOf('/'))
    const key = isRemote ? `remote ${remote}` : 'Local'
    const title = isRemote ? name.slice(remote.length + 1) : name
    const id = `${isRemote ? 'remote' : 'local'}/${name}`
    groups.set(key, [...(groups.get(key) ?? []), { id, name, title }])
  }
  return [...groups]
    .filter(([, branches]) => branches.length > 0)
    .map(([key, branches]) => ({
      id: key,
      title: key.replace('remote ', ''),
      branches: branches.sort(
        (a, b) =>
          Number(isCurrent(b.id)) - Number(isCurrent(a.id)) ||
          a.title.localeCompare(b.title, undefined, { numeric: true })
      )
    }))
}
