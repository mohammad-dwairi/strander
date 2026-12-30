import type { FC } from 'react'
import { Button, type PressEvent } from 'react-aria-components'

import { Hint } from '@components/controls'
import { useShownKeys } from '@components/keymap'
import styles from './controls.module.css'

interface ZoomLevelProps {
  readonly scale: number
  readonly onReset: (event: PressEvent) => void
}

/** How large the board is drawn. A press draws it as large as it is. */
export const ZoomLevel: FC<ZoomLevelProps> = ({ scale, onReset }) => {
  const level = `${Math.round(scale * 100)}%`
  const keys = useShownKeys('zoomReset')
  return (
    <Button aria-label={`Reset zoom, now ${level}`} className={styles.level} onPress={onReset}>
      <Hint text={keys ? `Reset zoom ${keys}` : 'Reset zoom'} saysMore>
        {level}
      </Hint>
    </Button>
  )
}
