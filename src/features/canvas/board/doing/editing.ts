import { change, changeEdge, GRID, grown, isBare, type Point } from '@records/canvas'
import { type ShapePart, written } from '../../card'
import type { BoardState } from '../state/use-board-state'
import type { Growing } from './growing'

/** The most that a card grows by its text. */
const HIGHEST = 20_000

export type EditingOnBoard = ReturnType<typeof editingOf>

/** How the texts on the board are written. */
export const editingOf = (state: BoardState, { commit, focusPart }: Growing) => {
  const { saved, board, byId, edges, itemOf, editing, setEditing, setChosen, onOpen } = state
  const canEdit = (id: string) => {
    const node = byId.get(id)
    if (node?.type === 'shape') {
      return !isBare(node.shape)
    }
    if (node?.type !== 'item') {
      return true
    }
    const kind = itemOf(node)?.kind
    return kind === 'plan' || kind === 'document'
  }
  return {
    canEdit,
    /** Writes what a node says or the label of a line, with the cursor at a place of the screen or at the end. */
    edit: (id: string, end?: 'from' | 'to', at?: Point) => {
      const node = byId.get(id)
      if (canEdit(id)) {
        setChosen(new Set([id]))
        setEditing({ id, at, end })
      } else if (node?.type === 'item' && itemOf(node)) {
        onOpen(node.itemId)
      }
    },
    stopEditing: () => {
      if (!editing) {
        return
      }
      setEditing(undefined)
      focusPart(editing.id)
    },
    /** Takes what is typed in a card, and makes the card as high as its text. */
    type: (id: string, text: string, part: ShapePart = 'name') => {
      if (edges.some((edge) => edge.id === id)) {
        const label = editing?.end ? (`${editing.end}Label` as const) : 'label'
        return commit(changeEdge(saved, id, { [label]: text }), id)
      }
      const { offsetHeight } = board.current!.querySelector<HTMLElement>(`[data-part="${id}"]`)!
      const typed = change(saved, id, (node) => {
        switch (node.type) {
          case 'group':
            return { ...node, label: text }
          case 'shape':
            return grown(written(node, part, text))
          case 'text':
          case 'page': {
            const needed = Math.min(HIGHEST, Math.ceil(offsetHeight / GRID) * GRID)
            return { ...node, text, height: offsetHeight > node.height ? needed : node.height }
          }
          default:
            return node
        }
      })
      commit(typed, id)
    }
  }
}
