import type { FC } from 'react'

import { LINE } from '@components/diagram-text'

interface WordsProps {
  readonly lines: readonly string[]
  readonly x: number
  readonly y: number
  readonly anchor?: 'start' | 'middle' | 'end'
}

/** Lines of words of which the first stands at `y`. */
export const Words: FC<WordsProps> = ({ lines, x, y, anchor = 'middle' }) => (
  <text textAnchor={anchor}>
    {lines.map((line, index) => (
      <tspan key={index} x={x} y={y + index * LINE}>
        {line}
      </tspan>
    ))}
  </text>
)
