import { v7 as newId } from 'uuid'

import {
  around,
  boundsOf,
  type Box,
  boxBetween,
  connect,
  copyOf,
  GRID,
  MOST_EDGES,
  move,
  pick,
  placed,
  pointOn,
  remove,
  withContents
} from '@records/canvas'
import type { BoardState } from '../state'
import type { Growing } from './growing'

export type SelectionActions = ReturnType<typeof selectionOf>

/** What is done with all that is selected. */
export const selectionOf = (state: BoardState, { commit, grow, focusBoard }: Growing) => {
  const { saved, nodes, edges, byId, selected, selectedNodes, setEditing, setRefused, setView, show } = state
  /** The boxes of what is selected. Of a line it is the box between its two ends. */
  const boxes = (): Box[] => {
    const lines = edges.filter(({ id }) => selected.has(id))
    return [
      ...selectedNodes,
      ...lines.map((edge) =>
        boxBetween(pointOn(byId.get(edge.fromNode)!, edge.fromSide), pointOn(byId.get(edge.toNode)!, edge.toSide))
      )
    ]
  }
  return {
    removeAll: () => {
      if (selected.size === 0) {
        return
      }
      commit(remove(saved, selected))
      setEditing(undefined)
      focusBoard()
    },
    duplicate: () => {
      if (selectedNodes.length > 0) {
        grow(copyOf(pick(saved, selected), { x: 2 * GRID, y: 2 * GRID }, newId))
      }
    },
    /** Puts a group around what is selected. */
    group: () => {
      const box = around(selectedNodes)
      if (!box) {
        return
      }
      const id = newId()
      const group = placed({ type: 'group', id, ...box, colour: null, label: '' })
      grow({ nodes: [group], edges: [] })
      setEditing({ id })
    },
    connectBoth: () => {
      const [from, to] = selectedNodes
      const next = connect(saved, newId(), from, to)
      if (next.edges.length > MOST_EDGES) {
        setRefused('full')
      } else {
        commit(next)
      }
    },
    showSelected: () => show(boundsOf(boxes())),
    /** Moves what is selected, or the board when nothing is. To move something else is another step to undo. */
    nudge: (x: number, y: number) => {
      if (selectedNodes.length === 0) {
        return setView((view) => ({ ...view, x: view.x - 3 * x, y: view.y - 3 * y }))
      }
      commit(move(saved, withContents(nodes, selected), { x, y }), `nudge ${[...selected].join(' ')}`)
    }
  }
}
