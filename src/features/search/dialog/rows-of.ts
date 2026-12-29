import type { Workspace } from '@ipc/types/workspace'
import type { Target } from '../results'
import { fewOf, type Group, type Row } from './group'

/** The groups that have something, with the rows that are shown of each, and the one that is chosen. */
export const rowsOf = (groups: readonly Group[], isAll: boolean, chosen: number) => {
  const shown = groups
    .filter(({ results }) => results.length > 0)
    .map((group) => ({ ...group, rows: isAll ? fewOf(group) : group.results }))
  const rows: readonly Row[] = shown.flatMap(({ rows }) => rows)
  const at = Math.min(chosen, rows.length - 1)
  const row = rows.at(at)
  const chosenKind = shown.find(({ rows }) => row && rows.includes(row))?.kind
  return {
    shown,
    count: rows.length,
    at,
    row,
    // What comes later stands below, so a row stays once everything above it is there.
    isRowSettled:
      row !== undefined &&
      groups.slice(0, groups.findIndex(({ kind }) => kind === chosenKind) + 1).every(({ isSettled }) => isSettled),
    target: row && 'opens' in row ? row.opens : undefined
  }
}

/** Whether a row leads to a workspace that can have a window of its own, as all but Home. */
export const canOpenBeside = (target: Target | undefined, workspaces: readonly Workspace[]) =>
  target !== undefined &&
  'workspaceId' in target &&
  workspaces.some(({ id, isPersonal }) => id === target.workspaceId && !isPersonal)
