import type { FC } from 'react'

import { boundsOf } from '@records/canvas'
import { SelectionBar, Tools, ViewControls } from '../../controls'
import { middleOfLine } from '../../lines'
import styles from '../board.module.css'
import { type BoardState, still, useBoardModel } from '../state'

/** The room of the name of an item, a sheet or a group, which stands over it. */
const NAME = 26

/** The box around what is selected. Of lines alone it is that around their middles. */
const selectedBounds = ({ selectedNodes, selected, edges, byId, shifts }: BoardState) => {
  if (selectedNodes.length > 0) {
    return boundsOf(selectedNodes)
  }
  const middles = edges
    .filter(({ id }) => selected.has(id))
    .map((edge) =>
      middleOfLine({ edge, shift: shifts.get(edge.id), from: byId.get(edge.fromNode)!, to: byId.get(edge.toNode)! })
    )
  return boundsOf(middles.map((middle) => ({ ...middle, width: 0, height: 0 })))
}

/** The bars over the board: that of what is selected, the tools, and those of the view. */
export const Bars: FC = () => {
  const { state, doing } = useBoardModel()
  const { view, size, zoom, canvas, live, menu, editing, selectedNodes } = state
  const { tool, setPicking, isShapesOpen, setShapesOpen } = state
  const { actions } = doing
  const bounds = live === still && !menu && !editing ? selectedBounds(state) : undefined
  const isNamed = selectedNodes.some(({ type }) => type !== 'text' && type !== 'shape')
  return (
    <>
      {bounds && (
        <SelectionBar
          left={(bounds.x + bounds.width / 2) * view.scale + view.x}
          top={(bounds.y - (isNamed ? NAME : 0)) * view.scale + view.y}
          width={size.width}
          on={actions}
        />
      )}
      <div className={styles.bars}>
        <Tools
          tool={tool}
          onTool={doing.choose}
          onPick={() => setPicking({})}
          onDescribe={actions.onDescribe}
          isShapesOpen={isShapesOpen}
          onShapesOpen={setShapesOpen}
        />
        <ViewControls
          scale={view.scale}
          onZoom={zoom}
          onPointed={doing.focusBoard}
          onShowAll={actions.onShowAll}
          hasDots={canvas.background === 'dots'}
          onDots={doing.showDots}
          onUndo={doing.undo}
          onRedo={doing.redo}
        />
      </div>
    </>
  )
}
