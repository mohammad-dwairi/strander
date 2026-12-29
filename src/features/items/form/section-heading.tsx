import type { FC } from 'react'

import { FreshNote } from '@features/agents'
import type { Section } from '@ipc/types/section'
import { sectionWords } from '@records/item'
import styles from '../page/item-page.module.css'
import type { Fresh } from './fresh'

interface SectionHeadingProps {
  readonly name: Section
  readonly fresh?: Fresh
}

/** The heading of a section, with who has just written in it beside it. */
export const SectionHeading: FC<SectionHeadingProps> = ({ name, fresh }) => (
  <div className={styles.headed}>
    <h2 className={styles.heading}>{sectionWords[name]}</h2>
    <FreshNote part={fresh?.get(sectionWords[name])} />
  </div>
)
