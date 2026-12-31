import type { Canvas } from '@ipc/types/canvas'
import type { CanvasEdge } from '@ipc/types/canvas-edge'
import { hasNode, hasRoomFor, join, type Parts } from '@records/canvas'
import { isWriting } from '../board-elements'
import type { BoardState } from '../state'

export type Growing = ReturnType<typeof growingOf>

/** How the canvas changes, and where the focus goes after it. */
export const growingOf = ({ board, history, latest, setRefused, setChosen }: BoardState) => {
  const commit = (next: Canvas, part?: string) => {
    setRefused(undefined)
    history.commit(next, part)
  }
  /**
   * Makes a change to the canvas as it is by now, which is another one than when the drag for it began if an app has
   * changed it meanwhile. What it adds needs room, and it says whether there is.
   */
  const commitToLatest = (to: (canvas: Canvas) => Canvas, added?: Parts) => {
    const { saved, history } = latest.current
    const hasRoom = !added || hasRoomFor(saved, added)
    setRefused(hasRoom ? undefined : 'full')
    if (hasRoom) {
      history.commit(to(saved))
    }
    return hasRoom
  }
  /** Moves the focus in the frame after the next, once what closes has given it back to what opened it. */
  const focusLater = (focus: () => void) =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const { activeElement } = document
        if (!activeElement || !isWriting(activeElement)) {
          focus()
        }
      })
    )
  const focusBoard = () => board.current?.focus({ preventScroll: true })
  const focusPart = (id: string) =>
    board.current?.querySelector<HTMLElement>(`[data-part="${id}"][tabindex]`)?.focus({ preventScroll: true })
  /** Takes a step back or forth. What had the focus can go with it, and the keys have to work on after it. */
  const go = (step?: () => void) =>
    step &&
    (() => {
      setRefused(undefined)
      step()
      focusBoard()
    })
  return {
    commit,
    commitToLatest,
    focusLater,
    focusBoard,
    focusPart,
    undo: go(history.undo),
    redo: go(history.redo),
    /** Puts more on the board, unless that is more than a canvas holds, and says whether it did. */
    grow: (some: Parts, next: (canvas: Canvas) => Canvas = (canvas) => canvas) => {
      if (!commitToLatest((canvas) => next(join(canvas, some)), some)) {
        return false
      }
      setChosen(new Set(some.nodes.map(({ id }) => id)))
      focusLater(() => focusPart(some.nodes[0].id))
      return true
    },
    /** Adds a line, unless one of its nodes was deleted while it was drawn. */
    addLine: (line: CanvasEdge) => {
      const withLine = (canvas: Canvas) =>
        hasNode(canvas, line.fromNode) && hasNode(canvas, line.toNode)
          ? { ...canvas, edges: [...canvas.edges, line] }
          : canvas
      return commitToLatest(withLine, { nodes: [], edges: [line] })
    }
  }
}
