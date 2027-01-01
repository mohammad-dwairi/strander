import { type FC, useMemo } from 'react'

import { ItemPage } from '@features/items'
import type { NewCommentDraft } from '@features/versions'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import type { Words } from '@ipc/types/words'
import { useDocumentComments } from '@records/document-comment'
import type { Writings } from '@records/item'

export interface DocumentPageProps {
  readonly place: ItemOfPlace
  readonly writings: Writings
  /** Whether a version has its place. */
  readonly isAway: boolean
  readonly draft?: NewCommentDraft
  readonly chosen?: string
  readonly onAdd: (words: Words) => void
  readonly onChoose: (id: string) => void
}

/** The text of a document, which shows what words of it have a comment. */
export const DocumentPage: FC<DocumentPageProps> = ({ place, writings, isAway, draft, chosen, onAdd, onChoose }) => {
  const { data: comments } = useDocumentComments(place)
  const words = draft?.words
  const commented = useMemo(
    () => [
      ...(comments ?? []).flatMap(({ id, words, isClosed }) =>
        words && !isClosed ? { id, words, isChosen: id === chosen && !draft } : []
      ),
      ...(words ? [{ id: 'new', words, isChosen: true }] : [])
    ],
    [comments, chosen, draft, words]
  )
  return <ItemPage {...{ place, writings, isAway }} comments={{ commented, onAdd, onChoose }} />
}
