import type { FoundRecord } from '@ipc/types/found-record'

/** What a record is called in a text. A ticket is known by its name, as in `PAY-12`. */
export const nameOfRecord = ({ what, title }: FoundRecord) => (what.type === 'ticket' ? what.name : title)
