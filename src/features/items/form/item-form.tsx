import { type FC, useRef } from 'react'

import { WritingField } from '@components/controls'
import type { TextComments } from '@components/editor'
import type { Draft } from '@records/item'
import styles from '../page/item-page.module.css'
import { ContentForm } from './content-form'
import type { Fresh } from './fresh'

export interface ItemFormProps {
  readonly draft: Draft
  readonly fresh?: Fresh
  /** What is said about words of it, for an item that can have comments. */
  readonly comments?: TextComments
  readonly onChange: (draft: Draft) => void
}

/** What an item says, as it reads and to write in. Nothing has to be saved by the person. */
export const ItemForm: FC<ItemFormProps> = ({ draft, fresh, comments, onChange }) => {
  const { title } = draft
  const form = useRef<HTMLDivElement>(null)

  return (
    <div ref={form} className={styles.form}>
      <div>
        <div role="heading" aria-level={1} aria-label={title.trim() || 'No name'} className={styles.title}>
          <WritingField
            label="Name"
            isLine
            value={title}
            onChange={(title) => onChange({ ...draft, title })}
            maxLength={120}
            placeholder="Name"
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                form.current?.querySelector<HTMLElement>('[contenteditable=true]')?.focus()
              }
            }}
          />
        </div>
        {!title.trim() && (
          <p role="status" className={styles.hint}>
            It keeps its last name until you give it another.
          </p>
        )}
      </div>
      <ContentForm draft={draft} fresh={fresh} comments={comments} onChange={onChange} />
    </div>
  )
}
