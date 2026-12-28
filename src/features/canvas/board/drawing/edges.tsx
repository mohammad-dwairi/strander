import type { FC } from 'react'

import type { CanvasEdge } from '@ipc/types/canvas-edge'
import { nameOf } from '../../card'
import { Line } from '../../lines'
import styles from '../board.module.css'
import { useBoardModel } from '../state/board-model'
import { DraggedLine } from './dragged-line'

/** The lines between the nodes, and the one that is dragged. */
export const Edges: FC = () => {
  const { edges, byId, itemOf, shifts, selected, live } = useBoardModel().state
  const nameOfNode = (id: string) => nameOf(byId.get(id)!, itemOf(byId.get(id)))
  const nameOfLine = ({ fromNode, toNode, label }: CanvasEdge) =>
    `Line from ${nameOfNode(fromNode)} to ${nameOfNode(toNode)}${label && `: ${label}`}`
  return (
    <svg className={styles.lines} width="1" height="1">
      {edges.map(
        (edge) =>
          edge.id !== live.line?.edge?.id && (
            <Line
              key={edge.id}
              edge={edge}
              from={byId.get(edge.fromNode)!}
              to={byId.get(edge.toNode)!}
              shift={shifts.get(edge.id)}
              name={nameOfLine(edge)}
              isSelected={selected.has(edge.id)}
            />
          )
      )}
      <DraggedLine />
    </svg>
  )
}
