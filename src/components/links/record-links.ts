/** What a link to a record of Strander can lead to. A document, a canvas, a page of HTML and a scratch are items. */
const kinds = ['tracker', 'ticket', 'item', 'project'] as const

export type RecordKind = (typeof kinds)[number]

export interface RecordLink {
  readonly kind: RecordKind
  readonly id: string
}

const LINK = /^strander:\/\/([a-z]+)\/([\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})\/?(?:[?#].*)?$/i

/** The record that an address names, or nothing when it is no such address. What stands behind a "?" says nothing yet. */
export const recordAt = (address?: string | null): RecordLink | undefined => {
  const [, name, id] = LINK.exec(address ?? '') ?? []
  const kind = kinds.find((kind) => kind === name?.toLowerCase())
  return kind && { kind, id: id.toLowerCase() }
}

/**
 * What stands after the words of a link to a record: its name when they say another one, or that it is gone, which is
 * null. Nothing while it is not known.
 */
export const noteOfRecord = (words: string, name?: string | null) =>
  name === null ? ' (gone)' : name && name.toLowerCase() !== words.toLowerCase() ? ` (${name})` : ''

/** The address of a record. macOS does not know it, so nothing outside of Strander opens anything by it. */
export const recordAddress = ({ kind, id }: RecordLink) => `strander://${kind}/${id}`
