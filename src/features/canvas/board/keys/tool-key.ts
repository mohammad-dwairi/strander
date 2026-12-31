import type { KeyboardEvent } from 'react'

import { actionIn } from '@components/keymap'
import { toolOf, zoomSteps } from '../../controls'
import { isWriting } from '../board-elements'
import type { BoardModel } from '../state'

const actOf = (event: KeyboardEvent, { state, doing }: BoardModel): (() => void) | undefined => {
  const { tool, zoom, setShapesOpen, setPicking } = state
  const id = actionIn('canvas', event)
  switch (id) {
    case 'zoomIn':
      return () => zoom(zoomSteps.in)
    case 'zoomOut':
      return () => zoom(zoomSteps.out)
    case 'zoomReset':
      return () => zoom(zoomSteps.reset)
    case 'dots':
      return doing.showDots
    case 'groupCards':
      return doing.group
    default:
      break
  }
  if (event.repeat) {
    return undefined
  }
  if (id === 'canvasShape') {
    return () => setShapesOpen(true)
  }
  if (id === 'canvasItem') {
    return () => setPicking({})
  }
  const next = event.key === 'Escape' ? 'select' : id && toolOf(id)
  return next && next !== tool ? () => doing.choose(next) : undefined
}

/** The keys that work beside the board too, such as after a press in one of its bars. */
export const pressToolKey = (event: KeyboardEvent, model: BoardModel) => {
  // A menu and a dialog are no part of the board, but tell it of their keys.
  const isHere = event.currentTarget.contains(event.target as Node)
  if (!isHere || event.defaultPrevented || isWriting(event.target)) {
    return
  }
  const act = actOf(event, model)
  if (!act) {
    return
  }
  event.preventDefault()
  act()
}
