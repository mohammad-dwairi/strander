import type { CSSProperties, FC } from 'react'

import styles from '../board.module.css'
import { useBoardModel } from '../state/board-model'
import { Drags } from './drags'
import { EdgeLabels } from './edge-labels'
import { Edges } from './edges'
import { Nodes } from './nodes'

/** All that is on the board, moved and zoomed as one. */
export const World: FC = () => {
  const { view } = useBoardModel().state
  const style = {
    transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
    '--scale': view.scale
  } as CSSProperties
  return (
    <div className={styles.world} style={style}>
      <Edges />
      <EdgeLabels />
      <Nodes />
      <Drags />
    </div>
  )
}
