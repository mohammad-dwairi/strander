import type { CanvasEdge } from '@ipc/types/canvas-edge'
import type { LineChange } from '@ipc/types/line-change'
import type { NewLine } from '@ipc/types/new-line'
import { colourOf, ends } from '../part-kinds'

/** What is said of a line, as the canvas keeps it. */
export const lineWords = (line: NewLine | LineChange): Partial<CanvasEdge> => ({
  ...(line.label != null && { label: line.label }),
  ...(line.from_label != null && { fromLabel: line.from_label }),
  ...(line.to_label != null && { toLabel: line.to_label }),
  ...(line.from_end && { fromEnd: ends[line.from_end] }),
  ...(line.to_end && { toEnd: ends[line.to_end] }),
  ...(line.dashed != null && {
    style: line.dashed ? ('dashed' as const) : ('solid' as const)
  }),
  ...(line.color && { colour: colourOf(line.color) })
})
