import { type FC, useSyncExternalStore } from 'react'

import type { Writings } from '@records/item'
import styles from './item-actions.module.css'

interface UnsavedProps {
  readonly writings: Writings
}

/** Names what could not be saved, also when it is not on screen. */
export const Unsaved: FC<UnsavedProps> = ({ writings }) => {
  const all = useSyncExternalStore(writings.subscribe, writings.all)
  const failed = [...all.values()].filter(({ error }) => error)
  if (failed.length === 0) {
    return null
  }
  return <span className={styles.unsaved}>Not saved: {failed.map(({ saved }) => saved.title).join(', ')}</span>
}
