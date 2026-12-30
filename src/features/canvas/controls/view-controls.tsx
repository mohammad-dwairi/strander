import type { FC } from 'react'
import type { PressEvent } from 'react-aria-components'

import { IconButton } from '@components/controls'
import styles from './controls.module.css'
import { ZoomLevel } from './zoom-level'

export interface ViewControlsProps {
  readonly scale: number
  readonly onZoom: (to: (scale: number) => number) => void
  /** Called after a press with the pointer, so that the keys are for the board again. */
  readonly onPointed: () => void
  readonly onShowAll: () => void
  readonly hasDots: boolean
  readonly onDots: () => void
  /** Nothing while there is nothing to undo, or to do again. */
  readonly onUndo?: () => void
  readonly onRedo?: () => void
}

/** How much of the board is in sight, and the way back from a change. */
export const ViewControls: FC<ViewControlsProps> = ({
  scale,
  onZoom,
  onPointed,
  onShowAll,
  hasDots,
  onDots,
  onUndo,
  onRedo
}) => {
  const then =
    (act: () => void) =>
    ({ pointerType }: PressEvent) => {
      act()
      if (pointerType !== 'keyboard' && pointerType !== 'virtual') {
        onPointed()
      }
    }
  return (
    <div className={styles.view}>
      <div role="toolbar" aria-label="View" className={styles.bar}>
        <IconButton icon="undo" label="Undo" fixedKeys="⌘Z" isDisabled={!onUndo} onPress={onUndo} />
        <IconButton icon="redo" label="Redo" fixedKeys="⇧⌘Z" isDisabled={!onRedo} onPress={onRedo} />
        <span className={styles.line} />
        <IconButton
          icon="minus"
          label="Zoom out"
          keysOf="zoomOut"
          onPress={then(() => onZoom((scale) => scale / 1.25))}
        />
        <ZoomLevel scale={scale} onReset={then(() => onZoom(() => 1))} />
        <IconButton icon="plus" label="Zoom in" keysOf="zoomIn" onPress={then(() => onZoom((scale) => scale * 1.25))} />
        <IconButton icon="fit" label="Zoom to fit" keysOf="zoomToFit" onPress={then(onShowAll)} />
        <span className={styles.line} />
        <IconButton
          icon="dots"
          label={hasDots ? 'Hide the dots' : 'Show the dots'}
          keysOf="dots"
          aria-pressed={hasDots}
          onPress={then(onDots)}
        />
      </div>
    </div>
  )
}
