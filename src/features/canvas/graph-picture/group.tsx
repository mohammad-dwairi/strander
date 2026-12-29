import type { FC } from 'react'

import { Words } from '@components/diagram'
import type { GroupNode } from '@ipc/types/group-node'
import styles from './graph-picture.module.css'
import { cut } from './words-of-shape'

interface GroupProps {
  readonly node: GroupNode
}

export const Group: FC<GroupProps> = ({ node }) => {
  const { label, x, y, width, height } = node
  return (
    <>
      <rect className={styles.group} rx="8" {...{ x, y, width, height }} />
      <g className={styles.name}>
        <Words lines={[cut(label, Math.max(width, 80))]} x={x + 2} y={y - 8} anchor="start" />
      </g>
    </>
  )
}
