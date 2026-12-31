import type { EditorView } from 'prosemirror-view'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { type Gap, gapsFor, type Unit } from '../../schema'
import { scaleOf } from '../../view'
import { boxOf } from './unit-beside'

/** Where a line shows that a block goes. */
export interface DropLine {
  readonly top: number
  readonly left: number
}

export interface DraggedBlock {
  /** The pointer has gone far enough that the press is a drag. */
  readonly onStart: () => void
  readonly onLine: (line?: DropLine) => void
  /** It was let go where it was pressed. */
  readonly onPress: () => void
  /** The drag has ended, with the gap that the block goes to, or nothing when it was given up. */
  readonly onEnd: (gap?: Gap) => void
}

/** How far the pointer goes until a press is a drag, in pixels. */
const SLACK = 4

/** How near the edge of the page the pointer makes it scroll, in pixels. */
const EDGE = 48

const scrollerOf = (element: Element): Element | undefined => {
  for (let around = element.parentElement; around; around = around.parentElement) {
    if (getComputedStyle(around).overflowY === 'auto') {
      return around
    }
  }
  return undefined
}

/** The gap that is nearest to a height, with its place on the screen. */
const nearestGap = (view: EditorView, gaps: readonly Gap[], y: number) =>
  gaps
    .flatMap((gap) => {
      const box = boxOf(view, gap.beside)
      return box ? [{ gap, y: box[gap.edge], left: box.left }] : []
    })
    .reduce((one, other) => (Math.abs(other.y - y) < Math.abs(one.y - y) ? other : one))

/** Follows the pointer from a press on the handle of a block until it is let go. */
export const dragBlock = (
  event: ReactPointerEvent<HTMLButtonElement>,
  view: EditorView,
  unit: Unit,
  { onStart, onLine, onPress, onEnd }: DraggedBlock
) => {
  const { doc } = view.state
  const button = event.currentTarget
  const startedAt = event.clientY
  const scroller = scrollerOf(view.dom)
  let y = startedAt
  let gaps: readonly Gap[] | undefined
  let target: Gap | undefined
  let frame = 0
  button.setPointerCapture(event.pointerId)

  /** Draws the line where the block would go, and scrolls near an edge. */
  const follow = () => {
    // A text from elsewhere came meanwhile, and no gap is where it was.
    if (view.state.doc !== doc) {
      return end(false)
    }
    const page = button.offsetParent!.getBoundingClientRect()
    const scale = scaleOf(button.offsetParent)
    const nearest = nearestGap(view, gaps!, y)
    target = nearest.gap
    const offset = nearest.gap.edge === 'top' ? -5 : 5
    onLine({
      top: (nearest.y - page.top) / scale + offset,
      left: (nearest.left - page.left) / scale
    })
    if (scroller) {
      const { top, bottom } = scroller.getBoundingClientRect()
      const over = Math.min(0, y - top - EDGE) + Math.max(0, y - bottom + EDGE)
      scroller.scrollTop += over / 4
    }
    frame = requestAnimationFrame(follow)
  }
  const onMove = ({ clientY }: PointerEvent) => {
    y = clientY
    if (gaps || Math.abs(y - startedAt) < SLACK) {
      return
    }
    gaps = gapsFor(doc, unit)
    onStart()
    follow()
  }
  const end = (isDropped: boolean) => {
    cancelAnimationFrame(frame)
    button.removeEventListener('pointermove', onMove)
    button.removeEventListener('pointerup', onUp)
    button.removeEventListener('lostpointercapture', onLost)
    window.removeEventListener('keydown', onKey, true)
    onLine(undefined)
    if (gaps) {
      onEnd(isDropped && view.state.doc === doc ? target : undefined)
    } else if (isDropped) {
      onPress()
    }
  }
  const onUp = () => end(true)
  const onLost = () => end(false)
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') {
      return
    }
    event.preventDefault()
    event.stopPropagation()
    end(false)
  }
  button.addEventListener('pointermove', onMove)
  button.addEventListener('pointerup', onUp)
  button.addEventListener('lostpointercapture', onLost)
  window.addEventListener('keydown', onKey, true)
}
