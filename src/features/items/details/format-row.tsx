import type { FC } from 'react'

import { Icon } from '@components/controls'
import type { Part } from '@ipc/types/part'
import { sectionWords } from '@records/item'
import styles from './details.module.css'

export const FormatRow: FC<Part> = ({ section, state }) => (
  <li data-state={state} className={styles.row}>
    <Icon name={state === 'written' ? 'check' : 'minus'} />
    <span className={styles.name}>{sectionWords[section]}</span>
    {state !== 'written' && <span className={styles.state}>{state === 'empty' ? 'Empty' : 'Unfinished'}</span>}
  </li>
)
