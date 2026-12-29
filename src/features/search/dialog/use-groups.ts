import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { FoundFiles } from '@ipc/types/found-files'
import type { FoundGroup } from '@ipc/types/found-group'
import type { FoundLines } from '@ipc/types/found-lines'
import type { FoundRecord } from '@ipc/types/found-record'
import { type SearchPlace, useFoundCode, useFoundRecords } from '@records/search'
import { useWorkspaceName } from '@records/workspace'
import { fileResults, lineResults, recordResults } from '../results'
import type { Group } from './group'
import { type SearchKind, searchKinds } from './kinds'

/** How much has to be typed for the text in the code. One letter is on nearly every line. */
const LEAST_OF_LINES = 2

/** What is looked for, and where. */
export interface Sought {
  readonly place: SearchPlace
  /** The names of the projects by their ids, where all of them are looked through. */
  readonly projectNames?: ReadonlyMap<string, string>
  readonly codebase?: CodebaseOfProject
  readonly kind: SearchKind
  readonly sought: string
}

const NONE: FoundGroup = { records: [], isCut: false }

/** Whether what was asked for is there, and not only what was found before it. */
const isThere = (asked: { readonly data: unknown; readonly error: unknown; readonly isPlaceholderData: boolean }) =>
  asked.error !== null || (asked.data !== undefined && !asked.isPlaceholderData)

/** What was found of the chosen kind, or of each one, in the order that they are listed in: what is quick to find first. */
export const useGroups = ({ place, projectNames, codebase, kind, sought }: Sought) => {
  const isAll = kind === 'all'
  const workspaceName = useWorkspaceName(place.workspaceId)
  const asks = (one: SearchKind) => (sought && (isAll || kind === one) ? sought : undefined)
  const records = useFoundRecords(place, asks('items') ?? asks('tickets'))
  const files = useFoundCode<FoundFiles>('find_code_files', codebase, asks('files'))
  const soughtInLines = sought.trim().length >= LEAST_OF_LINES ? asks('lines') : undefined
  const lines = useFoundCode<FoundLines>('find_code_lines', codebase, soughtInLines)
  const placeOf = ({ what, projectId }: FoundRecord) =>
    projectNames && what.type !== 'project' ? (projectId ? projectNames.get(projectId) : workspaceName) : undefined
  const ofRecords = (kind: 'projects' | 'items' | 'tickets', name: string): Group => {
    const { records: found, isCut } = records.data?.[kind] ?? NONE
    return {
      kind,
      name,
      results: recordResults(found, sought, placeOf),
      isCut,
      isSettled: isThere(records)
    }
  }
  const ofCode = (kind: 'files' | 'lines', found: typeof files | typeof lines, results: Group['results']): Group => ({
    kind,
    name: searchKinds[kind].name,
    results,
    isCut: found.data?.isCut ?? false,
    isSettled: isThere(found)
  })
  const groups: Group[] = []
  if (isAll && sought) {
    groups.push(ofRecords('projects', 'Projects'))
  }
  if (asks('items')) {
    groups.push(ofRecords('items', searchKinds.items.name))
  }
  if (asks('tickets')) {
    groups.push(ofRecords('tickets', searchKinds.tickets.name))
  }
  if (codebase && asks('files')) {
    groups.push(ofCode('files', files, fileResults(files.data)))
  }
  if (codebase && soughtInLines) {
    groups.push(ofCode('lines', lines, lineResults(lines.data)))
  }
  const failed = [records, files, lines].filter(({ error }) => error)
  return {
    groups,
    error: failed.at(0)?.error,
    retry: () => failed.forEach((query) => void query.refetch())
  }
}
