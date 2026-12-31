import { type FC, type KeyboardEvent, type PointerEvent, useRef } from 'react'

import styles from './resize-handle.module.css'

export interface ResizeHandleProps {
  /** Names the panel that it resizes. */
  readonly label: string
  /** The side that the panel is on. */
  readonly side: 'left' | 'right' | 'bottom'
  /** The custom property that holds the size, on the element around both. */
  readonly property: `--${string}`
  /** The width of a panel at the left or the right, and the height of one at the bottom. */
  readonly size: number
  /** The size that a double click gives back. */
  readonly first: number
  readonly least: number
  readonly most: number
  readonly onChange: (size: number) => void
  /** Whether a line is between the two, and no gap. */
  readonly isOnLine?: boolean
}

const STEP = 16

/**
 * The edge of a panel, in the element beside it. The pointer drags it, the arrow keys move it, and a double click gives
 * the first size back.
 */
export const ResizeHandle: FC<ResizeHandleProps> = ({
  label,
  side,
  property,
  size,
  first,
  least,
  most,
  onChange,
  isOnLine
}) => {
  const drag = useRef<{ at: number; from: number; to: number }>(undefined)
  const isBottom = side === 'bottom'
  const towards = side === 'left' ? 1 : -1
  const limit = (size: number) => Math.round(Math.min(most, Math.max(least, size)))
  const placeOf = (event: PointerEvent) => (isBottom ? event.clientY : event.clientX)
  /** The size on screen, which a small window can keep under the one that was chosen. */
  const drawn = (handle: HTMLElement) => {
    const beside = handle.parentElement
    const panel = side === 'left' ? beside?.previousElementSibling : beside?.nextElementSibling
    const drawn = panel?.getBoundingClientRect()
    return (isBottom ? drawn?.height : drawn?.width) || size
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return
    }
    const handle = event.currentTarget
    const from = drawn(handle)
    handle.setPointerCapture?.(event.pointerId)
    drag.current = { at: placeOf(event), from, to: from }
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const { current } = drag
    if (!current) {
      return
    }
    const to = limit(current.from + (placeOf(event) - current.at) * towards)
    if (to === limit(current.to)) {
      return
    }
    current.to = to
    // Only the style follows the pointer, so that nothing in the window is drawn again at each step.
    const around = event.currentTarget.parentElement?.parentElement
    around?.style.setProperty(property, `${to}px`)
  }
  const onDragEnd = () => {
    const { current } = drag
    drag.current = undefined
    if (current && current.to !== current.from) {
      onChange(current.to)
    }
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const [less, more] = isBottom ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight']
    const step = { [less]: -STEP, [more]: STEP }[event.key]
    if (!step) {
      return
    }
    event.preventDefault()
    onChange(limit(drawn(event.currentTarget) + step * towards))
  }

  return (
    <div
      role="separator"
      aria-label={label}
      aria-orientation={isBottom ? 'horizontal' : 'vertical'}
      aria-valuenow={size}
      aria-valuemin={least}
      aria-valuemax={most}
      tabIndex={0}
      data-side={side}
      data-on-line={isOnLine}
      className={styles.handle}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onDragEnd}
      onLostPointerCapture={onDragEnd}
      onDoubleClick={() => onChange(first)}
      onKeyDown={onKeyDown}
    />
  )
}
