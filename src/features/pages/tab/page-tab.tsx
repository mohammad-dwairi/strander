import type { FC } from 'react'

import type { ItemOfPlace } from '@ipc/types/item-of-place'
import type { Writings } from '@records/item'
import { FinishedPage } from './finished-page'
import { PageFile } from './page-file'

export interface PageTabProps {
  readonly place: ItemOfPlace
  /** Whether the person asked for the file that the page is made of. */
  readonly isFileShown: boolean
  /** Leads from the file back to the page. */
  readonly onShowPage: () => void
  /** Whether it is in the other one of the two themes, because the person asked for that. */
  readonly isTurned: boolean
  readonly writings: Writings
}

/** A page of HTML in its tab, as one finished thing. What it is made of is there, to write in too, when the person asks for it. */
export const PageTab: FC<PageTabProps> = ({ place, isFileShown, onShowPage, isTurned, writings }) =>
  isFileShown ? (
    <PageFile place={place} writings={writings} onShowPage={onShowPage} />
  ) : (
    <FinishedPage place={place} isTurned={isTurned} />
  )
