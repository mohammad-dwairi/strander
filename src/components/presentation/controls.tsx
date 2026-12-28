import type { FC } from 'react'

import { IconButton } from '@components/controls'
import styles from './presentation.module.css'

/** What the pointer does over a screen: it is a dot for all to see, or it draws. */
export type Tool = 'point' | 'draw'

export interface ControlsProps {
  readonly at: number
  readonly count: number
  readonly tool?: Tool
  readonly hasDrawn: boolean
  readonly goTo: (to: number) => void
  readonly toggle: (tool: Tool) => void
  readonly clear: () => void
  readonly onEnd: () => void
}

/** The controls at the lower edge of a presentation. */
export const Controls: FC<ControlsProps> = ({ at, count, tool, hasDrawn, goTo, toggle, clear, onEnd }) => (
  <div role="toolbar" aria-label="Presentation" className={styles.controls}>
    <IconButton
      icon="chevron-left"
      label="Previous"
      fixedKeys="←"
      preventFocusOnPress
      isDisabled={at === 0}
      onPress={() => goTo(at - 1)}
    />
    <span role="status" aria-label={`Screen ${at + 1} of ${count}`} className={styles.count}>
      {at + 1} / {count}
    </span>
    <IconButton
      icon="chevron-right"
      label="Next"
      fixedKeys="→"
      preventFocusOnPress
      isDisabled={at === count - 1}
      onPress={() => goTo(at + 1)}
    />
    <span className={styles.gap} />
    <IconButton
      icon="pointer"
      label="Pointer"
      fixedKeys="P"
      preventFocusOnPress
      aria-pressed={tool === 'point'}
      onPress={() => toggle('point')}
    />
    <IconButton
      icon="pen"
      label="Draw"
      fixedKeys="D"
      preventFocusOnPress
      aria-pressed={tool === 'draw'}
      onPress={() => toggle('draw')}
    />
    {hasDrawn && <IconButton icon="eraser" label="Clear drawing" fixedKeys="C" preventFocusOnPress onPress={clear} />}
    <span className={styles.gap} />
    <IconButton icon="close" label="End presentation" fixedKeys="Esc" preventFocusOnPress onPress={onEnd} />
  </div>
)
