import { v7 as newId } from 'uuid'

import type { Shape } from '@ipc/types/shape'
import { emptyShape, isBare, lineBetween, opposite, usualEnds } from '@records/canvas'
import { isMaking, type Made, type Tool } from '../../controls'
import type { Spot } from '../state/live'
import { type BoardState, NONE } from '../state/use-board-state'
import type { Growing } from './growing'
import { type NewNode, newNode } from './new-node'

export type Making = ReturnType<typeof makingOf>

/** What makes something new on the board, and the tools for it. */
export const makingOf = (state: BoardState, { grow, focusBoard, focusLater }: Growing) => {
  const { nodes, byId, seen, setTool, setEditing, setChosen } = state
  /** Puts a node on the board: around its spot, or where the loose line ends. */
  const put = (node: NewNode, { at, box, line }: Spot) => {
    const side = line && opposite(line.from.side)
    const id = newId()
    const created = newNode(id, node, { at, box, side }, nodes, seen)
    grow({ nodes: [created], edges: [] }, (canvas) => {
      if (!line || !side) {
        return canvas
      }
      const edge = {
        ...lineBetween(newId(), [line.from.id, line.from.side], [id, side]),
        ...usualEnds(byId.get(line.from.id), created)
      }
      return { ...canvas, edges: [...canvas.edges, edge] }
    })
    return id
  }
  const write = (spot: Spot) => setEditing({ id: put({ type: 'text', text: '' }, spot) })
  const newPage = (spot: Spot) => {
    // On the paper of the page that was in use last.
    const last = nodes.findLast((node) => node.type === 'page')
    const paper = last?.paper ?? 'dark'
    setEditing({ id: put({ type: 'page', text: '', paper }, spot) })
  }
  const newGroup = (spot: Spot) => setEditing({ id: put({ type: 'group', label: '' }, spot) })
  const addShape = (shape: Shape, spot: Spot) => {
    const id = put(emptyShape(shape), spot)
    if (!isBare(shape)) {
      setEditing({ id })
    }
  }
  return {
    put,
    write,
    newPage,
    newGroup,
    addShape,
    /** Makes what the tool is for, and gives the pointer back to choose and to move. */
    make: (made: Made, spot: Spot) => {
      setTool('select')
      if (made === 'card') {
        write(spot)
      } else if (made === 'page') {
        newPage(spot)
      } else if (made === 'group') {
        newGroup(spot)
      } else {
        addShape(made, spot)
      }
    },
    choose: (tool: Tool) => {
      setTool(tool)
      setEditing(undefined)
      if (isMaking(tool)) {
        setChosen(NONE)
      }
      focusBoard()
      focusLater(focusBoard)
    }
  }
}
