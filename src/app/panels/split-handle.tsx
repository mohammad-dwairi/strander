import { type FC, type KeyboardEvent, type PointerEvent, useRef } from 'react'

import { resizeStyles as resize } from '@components/controls'
import styles from './split-handle.module.css'
import { HALF, LEAST, MOST, type useShare } from './use-share'

/** How much of the page each side has, on the element around both. */
export const SHARES = ['--share-left', '--share-right'] as const

const STEP = 0.02

const limit = (share: number) => Math.min(MOST, Math.max(LEAST, share))

/**
 * The line between the two sides of the page. The pointer drags it, the arrow keys move it, and a double click makes both
 * sides as wide as each other.
 */
export const SplitHandle: FC<ReturnType<typeof useShare>> = ({ size: share, onChange }) => {
  const dragged = useRef<number>(undefined)
  const onPointerMove = (event: PointerEvent) => {
    if (dragged.current === undefined) {
      return
    }
    const around = event.currentTarget.closest('main')!
    const { left, width } = around.getBoundingClientRect()
    const to = limit((event.clientX - left) / width)
    dragged.current = to
    // Only the style follows the pointer, so that nothing in the window is drawn again at each step.
    around.style.setProperty(SHARES[0], `${to}`)
    around.style.setProperty(SHARES[1], `${1 - to}`)
  }
  const onDragEnd = () => {
    const to = dragged.current
    dragged.current = undefined
    if (to !== undefined && to !== share) {
      onChange(to)
    }
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const by = { ArrowLeft: -STEP, ArrowRight: STEP }[event.key]
    if (!by) {
      return
    }
    event.preventDefault()
    onChange(limit(share + by))
  }
  return (
    <div className={styles.gap}>
      <div
        role="separator"
        aria-label="Resize the two sides"
        aria-orientation="vertical"
        aria-valuenow={Math.round(share * 100)}
        aria-valuemin={LEAST * 100}
        aria-valuemax={MOST * 100}
        tabIndex={0}
        data-side="left"
        className={resize.handle}
        onPointerDown={(event) => {
          if (event.button !== 0) {
            return
          }
          event.currentTarget.setPointerCapture?.(event.pointerId)
          dragged.current = share
        }}
        onPointerMove={onPointerMove}
        onPointerUp={onDragEnd}
        onLostPointerCapture={onDragEnd}
        onDoubleClick={() => onChange(HALF)}
        onKeyDown={onKeyDown}
      />
    </div>
  )
}
