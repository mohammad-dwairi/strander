import { arranged, boundsOf, tidied } from '@records/canvas'
import type { BoardActions } from '../../menu'
import type { BoardState } from '../state/use-board-state'
import { describingOf } from './describing'
import { editingOf } from './editing'
import { growingOf } from './growing'
import { makingOf } from './making'
import { selectionOf } from './selection'

export type BoardDoing = ReturnType<typeof doingOf>

/** All that can be done on a board, by what is on it now. */
export const doingOf = (state: BoardState) => {
  const { saved, selected, itemOf, show, setPicking, setDescribing, onOpen, onPresent } = state
  const growing = growingOf(state)
  const making = makingOf(state, growing)
  const editing = editingOf(state, growing)
  const selection = selectionOf(state, growing)
  const { commit, undo, redo } = growing
  const showDots = () => commit({ ...saved, background: saved.background === 'dots' ? 'plain' : 'dots' })
  const actions: BoardActions = {
    canvas: saved,
    selected,
    canEdit: editing.canEdit,
    itemOf,
    onChange: commit,
    onEdit: editing.edit,
    onOpen,
    onWrite: making.write,
    onNewPage: making.newPage,
    onPresent,
    onDots: showDots,
    onPick: setPicking,
    onGroup: selection.group,
    onShape: making.addShape,
    onDescribe: () => setDescribing(true),
    onTidy: arranged(saved, selected).size > 1 ? () => commit(tidied(saved, selected)) : undefined,
    onNewGroup: making.newGroup,
    onConnect: selection.connectBoth,
    onDuplicate: selection.duplicate,
    onRemove: selection.removeAll,
    onShowSelected: selection.showSelected,
    onShowAll: () => show(boundsOf(saved.nodes)),
    onUndo: undo,
    onRedo: redo
  }
  return {
    ...growing,
    ...making,
    ...editing,
    ...selection,
    describe: describingOf(state, growing),
    showDots,
    /** The same for the menu and the bars. */
    actions
  }
}
