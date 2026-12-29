import type { FC } from 'react'

import { ContentForm } from '@features/items'
import { useWriting } from '@records/item'
import { errorWords } from '@records/words'
import type { ItemContentProps } from './item-content'
import styles from './item-content.module.css'

/** A plan or a document to write in, in the place of what it says. It saves itself, as in its own tab. */
export const ItemWriting: FC<ItemContentProps> = ({ place, writings }) => {
  const { writing, failure } = useWriting(place, writings, { endsHere: true })
  return (
    <div className={styles.writing}>
      {failure && <p role="alert">{errorWords(failure)}</p>}
      {writing && <ContentForm draft={writing.draft} isInCard onChange={(draft) => writings.change(place.id, draft)} />}
    </div>
  )
}
