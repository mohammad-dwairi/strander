import type { FC } from 'react'

import { drawn } from './drawn-block'
import styles from './template-picture.module.css'
import type { Template } from './templates'

export interface TemplatePictureProps {
  readonly title: string
  /** Nothing for an empty page. */
  readonly template?: Template
}

/** The page of a new document in small, with the blocks that it starts with. */
export const TemplatePicture: FC<TemplatePictureProps> = ({ title, template }) => (
  <div className={styles.page}>
    <span data-empty={!title || undefined} className={styles.title}>
      {title || 'Your document'}
    </span>
    {template ? (
      template.make().blocks.map(drawn)
    ) : (
      <span className={styles.empty}>Write, or press / to add something.</span>
    )}
  </div>
)
