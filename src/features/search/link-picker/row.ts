import type { ReactNode } from 'react'

import { type ChosenLink, recordAddress, type RecordKind } from '@components/links'

/** What can be linked to, as the person chooses it. */
export interface Row extends ChosenLink {
  readonly id: string
  readonly name: string
  readonly note?: string
  readonly icon: ReactNode
}

/** What leads to a record. */
export const rowOf = (kind: RecordKind, id: string, words: string, icon: ReactNode): Row => ({
  id,
  name: words,
  words,
  icon,
  href: recordAddress({ kind, id })
})
