import type { FoundRecord } from '@ipc/types/found-record'
import { iconOf } from '../results'
import { nameOfRecord } from './name-of-record'
import { type Row, rowOf } from './row'

/** What was found in Strander, that of the project first. */
export const recordRows = (
  found: readonly FoundRecord[],
  projectId: string | null,
  placeOf: (record: FoundRecord) => string | undefined
) => {
  const isNear = (record: FoundRecord) => record.projectId === projectId
  return [...found.filter(isNear), ...found.filter((record) => !isNear(record))].map((record): Row => {
    const { id, what, title } = record
    const words = nameOfRecord(record)
    return {
      ...rowOf(what.type, id, words, iconOf(what)),
      name: what.type === 'ticket' ? `${words} ${title}` : title,
      note: placeOf(record)
    }
  })
}
