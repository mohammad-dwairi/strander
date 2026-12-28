import { createContext, use } from 'react'

import type { BoardDoing } from '../doing/doing-of'
import type { BoardState } from './use-board-state'

/** What a part of the board can show and do. */
export interface BoardModel {
  readonly state: BoardState
  readonly doing: BoardDoing
}

export const BoardContext = createContext<BoardModel | undefined>(undefined)

/** What the board around a part of it has. */
export const useBoardModel = () => {
  const model = use(BoardContext)
  if (!model) {
    throw new Error('A part of the board stands outside of it')
  }
  return model
}
