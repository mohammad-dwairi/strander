import type { FC } from 'react'

import type { Shape } from '@ipc/types/shape'
import { hasRows, outlineOf } from '@records/canvas'
import styles from './shape.module.css'

interface ShapeIconProps {
  readonly shape: Shape
}

/** A small drawing of a shape, for a menu that names it too. */
export const ShapeIcon: FC<ShapeIconProps> = ({ shape }) => {
  const isRound = shape === 'start' || shape === 'end' || shape === 'circle'
  const width = isRound ? 11 : 14
  const height = isRound ? 11 : shape === 'fork' ? 3 : 10
  const { body, marks } = outlineOf(shape, width, height)
  const box = 'M2 0h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2z'
  const path =
    shape === 'actor'
      ? 'M5 3a2 2 0 1 1 4 0a2 2 0 1 1-4 0M7 5v4M3.5 6.5h7M4 12l3-3 3 3'
      : hasRows(shape)
        ? `${box}M0 3.5h14`
        : shape === 'component'
          ? `${box}M8.5 2.5h3v3h-3z`
          : shape === 'database'
            ? 'M1 2.5c0-3 12-3 12 0v6c0 3-12 3-12 0zM1 2.5c0 3 12 3 12 0'
            : shape === 'process'
              ? box
              : shape === 'note'
                ? 'M1 0h8l4 4v6h-12zM9 0v4h4'
                : body + (marks ?? '')
  return (
    <svg
      aria-hidden
      width="16"
      height="16"
      viewBox={`${(width - 16) / 2} ${((shape === 'actor' ? 12 : height) - 16) / 2} 16 16`}
      className={styles.icon}
      data-full={shape === 'start' || shape === 'fork' || undefined}
    >
      <path d={path} />
    </svg>
  )
}
