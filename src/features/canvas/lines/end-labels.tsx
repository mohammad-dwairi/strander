import type { FC } from 'react'

import { endsOf, goesBack } from '@records/canvas'
import { EndLabel } from './end-label'
import type { LineProps } from './lines'

export interface EndLabelsProps extends Pick<LineProps, 'edge' | 'from' | 'to' | 'shift'> {
  /** The end whose label is written. */
  readonly editing?: 'from' | 'to'
  readonly onChange: (label: string) => void
}

/** What stands at the two ends of a line. */
export const EndLabels: FC<EndLabelsProps> = ({ edge, from, to, shift, editing, onChange }) => {
  const ends = endsOf(edge, from, to, shift)
  return (['from', 'to'] as const).map((end) => (
    <EndLabel
      key={end}
      edge={edge}
      end={end}
      at={ends[end]}
      isBack={goesBack(ends, edge.bends, end)}
      isEditing={editing === end}
      onChange={onChange}
    />
  ))
}
