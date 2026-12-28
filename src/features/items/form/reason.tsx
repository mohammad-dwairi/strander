import type { FC } from 'react'

import { WritingField } from '@components/controls'
import styles from '../page/item-page.module.css'

interface ReasonProps {
  readonly name: string
  readonly text: string
  readonly onChange: (text: string) => void
  readonly placeholder: string
  /** Whether it is out of sight while it is blank and nobody writes in its decision. */
  readonly isSeldom?: boolean
}

export const Reason: FC<ReasonProps> = ({ name, text, onChange, placeholder, isSeldom }) => (
  <div className={styles.reason} data-hidden={(isSeldom && !text) || undefined}>
    <span aria-hidden className={styles.reasonName}>
      {name}
    </span>
    <WritingField label={name} value={text} onChange={onChange} maxLength={2000} placeholder={placeholder} />
  </div>
)
