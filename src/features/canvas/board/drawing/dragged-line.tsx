import type { FC } from 'react'

import { opposite, pointOn, usualEnds } from '@records/canvas'
import { Curve } from '../../lines'
import styles from '../board.module.css'
import { useBoardModel } from '../state'

/** The line that is dragged, from the end that stays to the pointer or to the node that is under it. */
export const DraggedLine: FC = () => {
  const { live, byId, edges } = useBoardModel().state
  const { line } = live
  const start = line && byId.get(line.from.id)
  if (!start) {
    return null
  }
  const { from, to } = line
  const over = line.over && byId.get(line.over.id)
  const edge = edges.find(({ id }) => id === line.edge?.id)
  const isToEnd = line.edge?.end === 'to'
  const ends = edge
    ? { from: edge[isToEnd ? 'fromEnd' : 'toEnd'], to: edge[isToEnd ? 'toEnd' : 'fromEnd'] }
    : { from: usualEnds(start, over).fromEnd, to: usualEnds(start, over).toEnd }
  return (
    <g data-dragged data-colour={edge?.colour ?? undefined} className={styles.line}>
      <Curve
        from={{ point: pointOn(start, from.side), side: from.side, end: ends.from }}
        to={{
          point: over && line.over ? pointOn(over, line.over.side) : to,
          side: line.over?.side ?? opposite(from.side),
          end: ends.to
        }}
        style={edge?.style}
      />
    </g>
  )
}
