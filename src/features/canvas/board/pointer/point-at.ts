import type { Point } from '@records/canvas'
import type { BoardState } from '../state/use-board-state'

/** The place on the board that is under the pointer. */
export const pointAt = (
  { board, view }: Pick<BoardState, 'board' | 'view'>,
  event: { readonly clientX: number; readonly clientY: number }
): Point => {
  const { left, top } = board.current!.getBoundingClientRect()
  return {
    x: (event.clientX - left - view.x) / view.scale,
    y: (event.clientY - top - view.y) / view.scale
  }
}
