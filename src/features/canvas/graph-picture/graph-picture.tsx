import type { FC } from 'react'

import { Picture, Words } from '@components/diagram'
import { widthOf } from '@components/diagram-text'
import { boundsOf, type Parts, shiftsOf } from '@records/canvas'
import { Curve } from '../lines'
import styles from './graph-picture.module.css'
import { Group } from './group'
import { LabelGround } from './label-ground'
import { lineOf, nameOf } from './lines'
import { Shape } from './shape'

interface GraphPictureProps {
  readonly parts: Parts
}

/** A diagram as a picture in a text, with the shapes and the layout that a canvas gives it. */
export const GraphPicture: FC<GraphPictureProps> = ({ parts }) => {
  const { nodes, edges } = parts
  const boxes = new Map(nodes.map((node) => [node.id, node]))
  const shifts = shiftsOf({ nodes, edges })
  const lines = edges.map((edge) => lineOf(edge, boxes, shifts))
  const groups = nodes.filter((node) => node.type === 'group')
  const all = boundsOf([
    ...nodes,
    ...groups.map(({ x, y, width, label }) => ({
      x,
      y: y - 26,
      width: Math.max(width, Math.min(80, widthOf(label))),
      height: 26
    })),
    ...lines.flatMap(({ room }) => room)
  ])!
  return (
    <Picture
      label={nameOf(parts)}
      // The edge of a shape is drawn half outside of it.
      box={{
        x: all.x - 2,
        y: all.y - 2,
        width: all.width + 4,
        height: all.height + 4
      }}
    >
      {groups.map((node) => (
        <Group key={node.id} node={node} />
      ))}
      {lines.map(({ edge, ends }) => (
        <g key={edge.id} className={styles.line}>
          <Curve {...ends} bends={edge.bends} style={edge.style} />
        </g>
      ))}
      {nodes.map((node) => node.type === 'shape' && <Shape key={node.id} node={node} />)}
      {lines.map(({ edge, label, beside }) => (
        <g key={edge.id}>
          {label && (
            <>
              <LabelGround {...label} />
              <Words {...label} />
            </>
          )}
          {beside.map((words, index) => (
            <Words key={index} {...words} />
          ))}
        </g>
      ))}
    </Picture>
  )
}
