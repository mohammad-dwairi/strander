import { MenuItem, MenuLine } from '@components/controls'
import type { CanvasEdge } from '@ipc/types/canvas-edge'
import type { LineEnd } from '@ipc/types/line-end'
import { align, type Alignment, changeEdges } from '@records/canvas'
import type { BoardActions } from './board-actions'

const alignments: readonly {
  readonly id: Alignment
  readonly name: string
}[] = [
  { id: 'left', name: 'Left' },
  { id: 'centre', name: 'Center' },
  { id: 'right', name: 'Right' },
  { id: 'top', name: 'Top' },
  { id: 'middle', name: 'Middle' },
  { id: 'bottom', name: 'Bottom' },
  { id: 'row', name: 'In a row' },
  { id: 'column', name: 'In a column' }
]

/** How the selected nodes can be put in line, as items of a menu. */
export const alignItems = ({ canvas, selected, onChange }: BoardActions) =>
  alignments.map(({ id, name }) => (
    <MenuItem key={id} name={name} onAction={() => onChange(align(canvas, selected, id))} />
  ))

const ways: readonly {
  readonly name: string
  readonly fromEnd: LineEnd
  readonly toEnd: LineEnd
}[] = [
  { name: 'No arrow', fromEnd: 'none', toEnd: 'none' },
  { name: 'One way', fromEnd: 'none', toEnd: 'arrow' },
  { name: 'Both ways', fromEnd: 'arrow', toEnd: 'arrow' }
]

/** Which ends of the selected lines have an arrow, as items of a menu. */
export const directions = ({ canvas, selected, onChange }: BoardActions) => {
  const lines = canvas.edges.filter(({ id }) => selected.has(id))
  const isDashed = lines.every(({ style }) => style === 'dashed')
  const change = (part: Partial<CanvasEdge>) => onChange(changeEdges(canvas, selected, part))
  const arrows = ways.map(({ name, ...ends }) => (
    <MenuItem
      key={name}
      name={name}
      isCurrent={lines.every(({ fromEnd, toEnd }) => fromEnd === ends.fromEnd && toEnd === ends.toEnd)}
      onAction={() => change(ends)}
    />
  ))
  return (
    <>
      {arrows}
      <MenuLine />
      <MenuItem name="Dashed" isCurrent={isDashed} onAction={() => change({ style: isDashed ? 'solid' : 'dashed' })} />
    </>
  )
}
