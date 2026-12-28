import type { GitChange } from '@ipc/types/git-change'

/** The groups of changed files, in their order. No way of a file is like the id of one, because none ends with a slash. */
export const groups: readonly { id: string; title: string; of: readonly GitChange['kind'][] }[] = [
  { id: 'conflicts/', title: 'Merge Conflicts', of: ['conflicted'] },
  { id: 'changes/', title: 'Changes', of: ['added', 'modified', 'removed'] },
  { id: 'unversioned/', title: 'Unversioned Files', of: ['untracked'] }
]

/** A group with the files that are in it. */
export interface Group {
  readonly id: string
  readonly title: string
  readonly changes: readonly GitChange[]
}

/** The groups that have a file in them. */
export const groupsOf = (changes: readonly GitChange[]): readonly Group[] =>
  groups
    .map((group) => ({ ...group, changes: changes.filter(({ kind }) => group.of.includes(kind)) }))
    .filter(({ changes }) => changes.length > 0)
