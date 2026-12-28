import type { KeyboardEvent } from 'react'

import { actionIn } from '@components/keymap'
import { GRID } from '@records/canvas'
import { isMaking } from '../../controls'
import { isElsewhere, isWriting } from '../board-elements'
import type { BoardModel } from '../state/board-model'
import { NONE } from '../state/use-board-state'

type Act = (() => void) | undefined

/** Ends the text that is written, by Escape, and one of a line by Return too. */
const pressInText = (event: KeyboardEvent, { state, doing }: BoardModel) => {
  const { key } = event
  const isLine = event.target instanceof HTMLTextAreaElement
  const isDone = key === 'Escape' || (key === 'Enter' && isLine)
  if (!isDone || state.isForText.current) {
    return
  }
  const isPlan = isLine && state.byId.get(state.editing?.id ?? '')?.type === 'item'
  if (key === 'Enter' && isPlan) {
    return
  }
  event.preventDefault()
  doing.stopEditing()
}

/** What the keys do with ⌘ or ⌃. */
const actWithCommand = ({ key, shiftKey }: KeyboardEvent, { state, doing }: BoardModel): Act => {
  switch (key.toLowerCase()) {
    case 'a':
      return () => state.setChosen(new Set(state.nodes.map(({ id }) => id)))
    case 'z':
      return () => (shiftKey ? doing.redo : doing.undo)?.()
    case 'y':
      return () => doing.redo?.()
    default:
      return undefined
  }
}

const actByEscape = ({ state, doing }: BoardModel): Act => {
  if (state.tool !== 'select') {
    return () => doing.choose('select')
  }
  if (state.selected.size === 0) {
    return undefined
  }
  return () => {
    state.setChosen(NONE)
    doing.focusBoard()
  }
}

/** What a key alone does. */
const actAlone = ({ key, shiftKey }: KeyboardEvent, model: BoardModel): Act => {
  const { state, doing } = model
  const { tool, selected } = state
  const step = shiftKey ? 5 * GRID : GRID
  switch (key) {
    case ' ':
      return () => {
        state.isSpace.current = true
        state.setSpaceHeld(true)
      }
    case 'Escape':
      return actByEscape(model)
    case 'Enter': {
      if (isMaking(tool)) {
        return () => doing.make(tool, {})
      }
      const [only] = selected.size === 1 ? selected : []
      return () => only && doing.edit(only)
    }
    case 'Delete':
    case 'Backspace':
      return doing.removeAll
    case 'ArrowLeft':
      return () => doing.nudge(-step, 0)
    case 'ArrowRight':
      return () => doing.nudge(step, 0)
    case 'ArrowUp':
      return () => doing.nudge(0, -step)
    case 'ArrowDown':
      return () => doing.nudge(0, step)
    default:
      return undefined
  }
}

/** Opens the menu beside what has the focus, or in the middle of the board. */
const openMenu = (target: Element, { state }: BoardModel) => {
  const at = target.getBoundingClientRect()
  const corner =
    target === state.board.current
      ? { x: at.left + at.width / 2, y: at.top + at.height / 2 }
      : { x: at.left + 24, y: at.top + 24 }
  state.setMenu({ at: corner, spot: {} })
}

const actOf = (event: KeyboardEvent, model: BoardModel): Act => {
  const { actions, duplicate } = model.doing
  const { key, shiftKey } = event
  switch (actionIn('canvas', event)) {
    case undefined:
      break
    case 'duplicateCards':
      return duplicate
    case 'zoomToFit':
      return actions.onShowAll
    case 'zoomToSelection':
      return actions.onShowSelected
    default:
      // The bars around the board know the others too.
      return undefined
  }
  if (event.metaKey || event.ctrlKey) {
    return actWithCommand(event, model)
  }
  if (key === 'ContextMenu' || (key === 'F10' && shiftKey)) {
    return () => openMenu(event.target as Element, model)
  }
  return actAlone(event, model)
}

/** What a key does while the focus is on the board or on something there. */
export const pressKey = (event: KeyboardEvent, model: BoardModel) => {
  if (isElsewhere(model.state.board.current!, event)) {
    return
  }
  if (isWriting(event.target)) {
    return pressInText(event, model)
  }
  const act = actOf(event, model)
  if (!act) {
    return
  }
  event.preventDefault()
  act()
}
