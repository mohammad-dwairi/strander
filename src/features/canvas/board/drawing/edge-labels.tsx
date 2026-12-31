import type { FC } from 'react'

import { EndLabels, LineLabel, middleOfLine } from '../../lines'
import { useBoardModel } from '../state'

/** The words on the lines, in their middle and at their ends. */
export const EdgeLabels: FC = () => {
  const { state, doing } = useBoardModel()
  const { edges, byId, shifts, editing } = state
  // Where a line runs is reckoned at each move of the pointer, and most lines say nothing.
  const lines = edges
    .filter(({ id, label, fromLabel, toLabel }) => label || fromLabel || toLabel || id === editing?.id)
    .map((edge) => ({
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
