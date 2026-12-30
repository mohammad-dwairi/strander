import { type FC, useEffect, useRef } from 'react'

import { Banner } from '@components/controls'
import type { Action, Chord } from '@components/keymap'
import styles from './keymap-dialog.module.css'

interface TakenProps {
  readonly chord: Chord
  /** What has the keys now. */
  readonly by: readonly Action[]
  readonly onTake: () => void
  readonly onCancel: () => void
}

/** Asks who gets keys that something else has. */
export const Taken: FC<TakenProps> = ({ chord, by, onTake, onCancel }) => {
  const place = useRef<HTMLDivElement>(null)
  // The person has their hands on the keys, so Return takes them.
  useEffect(() => place.current?.querySelector('button')?.focus(), [])
  const names = by.map(({ name }) => name).join(' and ')
  return (
    <div ref={place} className={styles.taken}>
      <Banner
        kind="waiting"
        title={`${chord} is used for ${by.map(({ name, group }) => `${name} (${group})`).join(' and ')}`}
        actions={[
          { name: 'Use it here instead', kind: 'primary', onPress: onTake },
          { name: 'Cancel', kind: 'quiet', onPress: onCancel }
        ]}
      >
        {`If you use it here, ${names} ${by.length === 1 ? 'loses' : 'lose'} it.`}
      </Banner>
    </div>
  )
}
