import type { Canvas } from '@ipc/types/canvas'
import { hasRoomFor, join, type Parts } from '@records/canvas'
import { isWriting } from '../board-elements'
import type { BoardState } from '../state/use-board-state'

export type Growing = ReturnType<typeof growingOf>

/** How the canvas changes, and where the focus goes after it. */
export const growingOf = ({ saved, board, history, setFull, setChosen }: BoardState) => {
  const commit = (next: Canvas, part?: string) => {
    setFull(false)
    history.commit(next, part)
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
      setFull(false)
      step()
      focusBoard()
    })
  return {
    commit,
    focusLater,
    focusBoard,
    focusPart,
    undo: go(history.undo),
    redo: go(history.redo),
    /** Puts more on the board, unless that is more than a canvas holds. */
    grow: (some: Parts, next: (canvas: Canvas) => Canvas = (canvas) => canvas) => {
      if (!hasRoomFor(saved, some)) {
        return setFull(true)
      }
      commit(next(join(saved, some)))
      setChosen(new Set(some.nodes.map(({ id }) => id)))
      focusLater(() => focusPart(some.nodes[0].id))
    }
  }
}
