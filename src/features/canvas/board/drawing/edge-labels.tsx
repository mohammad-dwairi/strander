import type { FC } from 'react'

import { EndLabels, LineLabel, middleOfLine } from '../../lines'
import { useBoardModel } from '../state/board-model'

/** The words on the lines, in their middle and at their ends. */
export const EdgeLabels: FC = () => {
  const { state, doing } = useBoardModel()
  const { edges, byId, shifts, editing } = state
  const lines = edges.map((edge) => ({
    edge,
    shift: shifts.get(edge.id),
    from: byId.get(edge.fromNode)!,
    to: byId.get(edge.toNode)!,
    onChange: (label: string) => doing.type(edge.id, label)
  }))
  return (
    <>
      {lines.map(({ onChange, ...line }) => (
        <LineLabel
          key={line.edge.id}
          edge={line.edge}
          at={middleOfLine(line)}
          isEditing={line.edge.id === editing?.id && !editing.end}
          onChange={onChange}
        />
      ))}
      {lines.map((line) => (
        <EndLabels key={line.edge.id} {...line} editing={line.edge.id === editing?.id ? editing.end : undefined} />
      ))}
    </>
  )
}
