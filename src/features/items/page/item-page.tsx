import type { FC } from 'react'

import { useLook } from '@components/appearance'
import { Banner } from '@components/controls'
import type { TextComments } from '@components/editor'
import { useFreshParts } from '@features/agents'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { lookOf, useWriting, type Writings } from '@records/item'
import { errorWords } from '@records/words'
import { Cable } from '../cable'
import { ItemForm } from '../form'
import styles from './item-page.module.css'

export interface ItemPageProps {
  readonly place: ItemOfPlace
  readonly writings: Writings
  /** Whether something else has its place, such as an earlier version. What is typed in it can still be undone after that. */
  readonly isAway?: boolean
  readonly comments?: TextComments
}

/** A document or a scratch, which is read and written in the same place and looks the same for both. */
export const ItemPage: FC<ItemPageProps> = ({ place, writings, isAway = false, comments }) => {
  const fresh = useFreshParts(place.id)
  const { writing, failure, onRetry } = useWriting(place, writings)
  const content = writing?.draft.content
  const { hasTexture, hasCable, width } = useLook(content && lookOf(content))
  return (
    <div hidden={isAway} data-texture={hasTexture || undefined} className={styles.ground}>
      <article data-kind={content?.kind} data-cable={hasCable || undefined} data-width={width} className={styles.page}>
        {hasCable && <Cable />}
        {failure && <Banner onRetry={onRetry}>{errorWords(failure)}</Banner>}
        {writing && (
          <ItemForm
            draft={writing.draft}
            fresh={fresh}
            comments={comments}
            onChange={(draft) => writings.change(place.id, draft)}
          />
        )}
      </article>
    </div>
  )
}
