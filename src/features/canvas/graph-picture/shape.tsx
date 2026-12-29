import type { FC } from 'react'

import type { ShapeNode } from '@ipc/types/shape-node'
import { hasRows, isBare, outlineOf } from '@records/canvas'
import styles from './graph-picture.module.css'
import { Name } from './name'
import { Rows } from './rows'

interface ShapeProps {
  readonly node: ShapeNode
}

export const Shape: FC<ShapeProps> = ({ node }) => {
  const { shape, x, y, width, height } = node
  const { body, marks } = outlineOf(shape, width, height)
  return (
    <g data-shape={shape} transform={`translate(${x} ${y})`}>
      <path className={styles.body} d={body} />
      {hasRows(shape) && <Rows node={node} />}
      {marks && <path className={styles.marks} d={marks} />}
      {!hasRows(shape) && !isBare(shape) && <Name node={node} />}
    </g>
  )
}
