import type { FC } from 'react'

import { Markdown } from '@components/markdown'
import { PageFrame } from '@features/pages'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import { useItem, type Writings } from '@records/item'
import { useOpenWriting } from '@records/saving'
import { errorWords } from '@records/words'
import styles from './item-content.module.css'
import { SmallBoard } from './small-board'

export interface ItemContentProps {
  readonly place: ItemOfPlace
  readonly writings: Writings
  /** Whether a canvas has its words, where it is large enough for some of them to be read. */
  readonly hasWords?: boolean
}

/** What an item says, as it is now, also when it is being written elsewhere in the window. */
export const ItemContent: FC<ItemContentProps> = ({ place, writings, hasWords = false }) => {
  const { data: item, error } = useItem(place)
  const writing = useOpenWriting(writings, place.id)
  const draft = writing?.draft ?? item?.details
  if (!draft) {
    return error && <p className={styles.nothing}>{errorWords(error)}</p>
  }
  const { content } = draft
  if (content.kind === 'canvas') {
    return <SmallBoard canvas={content} place={place} hasWords={hasWords} />
  }
  if (content.kind === 'page') {
    return item && <PageFrame place={place} title={item.details.title} revision={item.revision} isPicture />
  }
  if (content.kind === 'tour') {
    return (
      <div className={styles.writing}>
        {content.text && <Markdown text={content.text} level={2} />}
        <ol className={styles.steps}>
          {content.steps.map(({ title }, at) => (
            <li key={at}>{title}</li>
          ))}
        </ol>
      </div>
    )
  }
  return content.text ? (
    <Markdown text={content.text} level={2} />
  ) : (
    <p className={styles.nothing}>Nothing is written in it yet.</p>
  )
}
