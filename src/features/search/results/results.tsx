import type { ReactNode } from 'react'

import type { CodePlace } from '@components/code'
import { Icon } from '@components/controls'
import { type Mark, marksWithin } from '@components/lists'
import type { FoundFiles } from '@ipc/types/found-files'
import type { FoundLines } from '@ipc/types/found-lines'
import type { FoundRecord } from '@ipc/types/found-record'
import type { Workspace } from '@ipc/types/workspace'
import { FileIcon, nameOf } from '@records/codebase'
import { KindIcon } from '@records/item'
import { KindMark, TrackerIcon } from '@records/tracker'
import { WorkspaceMark } from '@records/workspace'
import { marksOf, startNear } from './words'

/** A row of what was found. */
export interface Result {
  readonly id: string
  readonly icon: ReactNode
  /** The name of a ticket or the key of a tracker, before its title. */
  readonly name?: string
  readonly nameMarks?: readonly Mark[]
  readonly text: string
  readonly marks: readonly Mark[]
  /** What tells it from others with the same text, or the words around what was found. */
  readonly where: string
  readonly whereMarks: readonly Mark[]
  /** The project that it is in, where several are looked through. */
  readonly project?: string
  /** What opens. */
  readonly opens: Target
}

export type Target =
  | { readonly path: string; readonly place?: CodePlace }
  | { readonly record: FoundRecord }
  | { readonly workspaceId: string }

/** The other workspaces, by what is typed or all of them, with the keys that lead to each. */
export const workspaceResults = (
  workspaces: readonly Workspace[],
  sought: string,
  keysOf: (workspace: Workspace) => string | undefined
): readonly Result[] => {
  const words = sought.toLowerCase().split(/\s+/)
  return workspaces
    .filter(({ name }) => words.every((word) => name.toLowerCase().includes(word)))
    .map((workspace) => ({
      id: workspace.id,
      icon: <WorkspaceMark workspace={workspace} size="small" />,
      text: workspace.name,
      marks: marksOf(workspace.name, sought),
      where: '',
      whereMarks: [],
      project: keysOf(workspace),
      opens: { workspaceId: workspace.id }
    }))
}

export const fileResults = (found?: FoundFiles): readonly Result[] =>
  (found?.files ?? []).map(({ path, marks }) => {
    const start = path.length - nameOf(path).length
    return {
      id: path,
      icon: <FileIcon name={nameOf(path)} />,
      text: path.slice(start),
      marks: marksWithin(marks, start, path.length),
      where: path.slice(0, Math.max(start - 1, 0)),
      whereMarks: marksWithin(marks, 0, start - 1),
      opens: { path }
    }
  })

export const lineResults = (found?: FoundLines): readonly Result[] =>
  (found?.lines ?? []).map(({ path, line, at, text, marks }) => ({
    id: `${path}:${line}`,
    icon: <FileIcon name={nameOf(path)} />,
    text,
    marks,
    where: `${nameOf(path)}:${line}`,
    whereMarks: [],
    opens: { path, place: { line, at } }
  }))

/** The records that were found, with the words marked here, because the core gives only a part of a text. */
export const recordResults = (
  records: readonly FoundRecord[],
  sought: string,
  /** Names where a record is, or nothing where all are in one place. */
  placeOf: (record: FoundRecord) => string | undefined
): readonly Result[] =>
  records.map((record) => {
    const { id, what, title, excerpt } = record
    const where = excerpt ? startNear(excerpt, sought) : ''
    const name = what.type === 'ticket' ? what.name : what.type === 'tracker' ? what.key : undefined
    return {
      id,
      icon: iconOf(what),
      name,
      nameMarks: name ? marksOf(name, sought) : [],
      text: title,
      marks: marksOf(title, sought),
      where,
      whereMarks: marksOf(where, sought),
      project: placeOf(record),
      opens: { record }
    }
  })

export const iconOf = (what: FoundRecord['what']) => {
  switch (what.type) {
    case 'project':
      return <Icon name="folder" />
    case 'item':
      return <KindIcon kind={what.kind} />
    case 'tracker':
      return <TrackerIcon />
    case 'ticket':
      return <KindMark kind={what.kind} />
  }
}
