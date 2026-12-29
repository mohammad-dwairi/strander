import type { FC } from 'react'

import type { Shape } from '@ipc/types/shape'
import { outlineOf } from '@records/canvas'
import styles from './shape.module.css'

interface ShapeIconProps {
  readonly shape: Shape
}

const BOX = 'M2 0h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2z'

const ROWS = `${BOX}M0 3.5h14`

/** The shapes whose own form says nothing when it is so small. */
const drawings: Partial<Record<Shape, string>> = {
  actor: 'M5 3a2 2 0 1 1 4 0a2 2 0 1 1-4 0M7 5v4M3.5 6.5h7M4 12l3-3 3 3',
  class: ROWS,
  entity: ROWS,
  component: `${BOX}M8.5 2.5h3v3h-3z`,
  database: 'M1 2.5c0-3 12-3 12 0v6c0 3-12 3-12 0zM1 2.5c0 3 12 3 12 0',
  process: BOX,
  note: 'M1 0h8l4 4v6h-12zM9 0v4h4'
}

const ROUND = { width: 11, height: 11 }

const sizes: Partial<Record<Shape, { readonly width: number; readonly height: number }>> = {
  start: ROUND,
  end: ROUND,
  circle: ROUND,
  fork: { width: 14, height: 3 }
}

/** A small drawing of a shape, for a menu that names it too. */
export const ShapeIcon: FC<ShapeIconProps> = ({ shape }) => {
  const { width, height } = sizes[shape] ?? { width: 14, height: 10 }
  const { body, marks = '' } = outlineOf(shape, width, height)
  return (
    <svg
      aria-hidden
      width="16"
      height="16"
      viewBox={`${(width - 16) / 2} ${((shape === 'actor' ? 12 : height) - 16) / 2} 16 16`}
      className={styles.icon}
      data-full={shape === 'start' || shape === 'fork' || undefined}
    >
      <path d={drawings[shape] ?? body + marks} />
    </svg>
  )
}
