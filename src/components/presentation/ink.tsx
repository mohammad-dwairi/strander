import { type FC, memo, type PointerEvent } from 'react'

import styles from './presentation.module.css'

type Point = readonly [x: number, y: number]

/** A line that was drawn, from the corner of what it is drawn on. */
export type Stroke = readonly Point[]

const round = (value: number) => Math.round(value * 10) / 10

/** A curve that goes through the middle between each two points, so that a hand's line has no corners. */
export const pathOf = ([first, ...rest]: Stroke): string => {
  const start = `M${first.map(round).join(' ')}`
  // A press without a move is a dot, which only a line with a length draws.
  if (rest.length === 0) {
    return `${start}h0.1`
  }
  const curves = rest.map(([x, y], place) => {
    const next = rest[place + 1]
    if (!next) {
      return `L${round(x)} ${round(y)}`
    }
    const middle = [(x + next[0]) / 2, (y + next[1]) / 2].map(round)
    return `Q${round(x)} ${round(y)} ${middle.join(' ')}`
  })
  return start + curves.join('')
}

const Line = memo(({ stroke }: { readonly stroke: Stroke }) => <path d={pathOf(stroke)} />)

export interface InkProps {
  readonly strokes: readonly Stroke[]
  readonly onChange: (change: (strokes: readonly Stroke[]) => readonly Stroke[]) => void
  /** Whether the pointer draws. What is drawn stays in sight without it. */
  readonly isDrawing: boolean
}

/** What is drawn over a screen. It lies on the text and scrolls with it, and is kept nowhere. */
export const Ink: FC<InkProps> = ({ strokes, onChange, isDrawing }) => {
  const pointOf = (event: PointerEvent): Point => {
    const { left, top } = event.currentTarget.getBoundingClientRect()
    return [event.clientX - left, event.clientY - top]
  }
  return (
    <svg
      aria-hidden
      className={styles.ink}
      data-drawing={isDrawing || undefined}
      onPointerDown={(event) => {
        if (event.button !== 0) {
          return
        }
        event.currentTarget.setPointerCapture(event.pointerId)
        const point = pointOf(event)
        onChange((strokes) => [...strokes, [point]])
      }}
      onPointerMove={(event) => {
        if ((event.buttons & 1) === 0) {
          return
        }
        const point = pointOf(event)
        onChange((strokes) => {
          const last = strokes.at(-1)
          return last ? [...strokes.slice(0, -1), [...last, point]] : strokes
        })
      }}
    >
      {strokes.map((stroke, place) => (
        <Line key={place} stroke={stroke} />
      ))}
    </svg>
  )
}
