import { type FC, useSyncExternalStore } from 'react'

import type { CommandError } from '@ipc/types/command-error'
import styles from './item-actions.module.css'

export interface UnsavedProps {
  /** What is being written, such as items or tickets. */
  readonly writings: {
    readonly subscribe: (listener: () => void) => () => void
    readonly all: () => ReadonlyMap<
      string,
      { readonly error?: CommandError; readonly saved: { readonly title: string } }
    >
  }
}

/** Names what could not be saved, also when it is not on screen. */
export const Unsaved: FC<UnsavedProps> = ({ writings }) => {
  const all = useSyncExternalStore(writings.subscribe, writings.all)
  const failed = [...all.values()].filter(({ error }) => error)
  if (failed.length === 0) {
    return null
  }
  return (
    <span data-unsaved className={styles.unsaved}>
      Not saved: {failed.map(({ saved }) => saved.title).join(', ')}
    </span>
  )
}
