import type { FC } from 'react'
import { Button, type PressEvent } from 'react-aria-components'

import { type ActionId, useShownKeys } from '@components/keymap'
import { Hint } from '../hint'
import styles from './zoom-level.module.css'

interface ZoomLevelProps {
  /** Names what a press does, for the tooltip and for assistive technology. */
  readonly label: string
  /** What does the same by keys, which the person can change. */
  readonly keysOf?: ActionId
  readonly scale: number
  readonly onPress: (event: PressEvent) => void
}

/** How large something is drawn. A press draws it as large as it is. */
export const ZoomLevel: FC<ZoomLevelProps> = ({ label, keysOf, scale, onPress }) => {
  const level = `${Math.round(scale * 100)}%`
  const keys = useShownKeys(keysOf)
  return (
    <Button aria-label={`${label}, now ${level}`} className={styles.level} onPress={onPress}>
      <Hint text={keys ? `${label} ${keys}` : label} saysMore>
        {level}
      </Hint>
    </Button>
  )
}
