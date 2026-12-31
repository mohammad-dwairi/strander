import type { FC, ReactNode } from 'react'

import type { PartId } from '@records/workspace'
import styles from './ghost.module.css'

interface GhostProps {
  readonly part: PartId
}

const dots = (widths: readonly number[]) => (
  <span className={styles.rows}>
    {widths.map((width) => (
      <span key={width}>
        <i className={styles.ring} />
        <i style={{ width: `${width}%` }} />
      </span>
    ))}
  </span>
)

const boxes = (widths: readonly number[], of: (width: number) => ReactNode, className: string) => (
  <span className={className}>
    {widths.map((width) => (
      <span key={width}>{of(width)}</span>
    ))}
  </span>
)

/** How strong the tiles of the days are, which repeats. */
const strengths = [0.45, 0.7, 1, 1]

const pictures: Readonly<Record<PartId, ReactNode>> = {
  begin: boxes([70, 60, 50], (width) => <i style={{ width: `${width}%` }} />, styles.cards),
  reminders: dots([55, 70, 40]),
  needs: dots([62, 48, 70]),
  workspaces: boxes(
    [44, 56],
    (width) => (
      <>
        <i className={styles.mark} />
        <i style={{ width: `${width}%` }} />
      </>
    ),
    styles.rows
  ),
  projects: boxes(
    [70, 60, 50],
    (width) => (
      <>
        <i style={{ width: `${width}%` }} />
        <i style={{ width: '90%' }} />
        <i style={{ width: '60%' }} />
      </>
    ),
    styles.cards
  ),
  continue: (
    <span className={styles.text}>
      {[55, 92, 84, 96, 48].map((width) => (
        <i key={width} style={{ width: `${width}%` }} />
      ))}
    </span>
  ),
  activity: (
    <span className={styles.tiles}>
      {Array.from({ length: 65 }, (_, at) => (
        <i key={at} style={{ opacity: strengths[(at * 7 + Math.floor(at / 5)) % strengths.length] }} />
      ))}
    </span>
  ),
  finished: (
    <span className={styles.columns}>
      {[14, 26, 20, 38, 30, 48, 34, 60].map((height) => (
        <i key={height} style={{ height }} />
      ))}
    </span>
  ),
  sprints: (
    <svg viewBox="0 0 200 68" preserveAspectRatio="none">
      <path d="M0 67H200" />
      <path strokeDasharray="4 4" d="M0 4L200 66" />
      <path strokeWidth="2.5" d="M0 4L40 8L70 26L110 30L140 44" />
    </svg>
  ),
  pins: boxes(
    [60, 44, 52, 66],
    (width) => (
      <>
        <i className={styles.sign} />
        <i style={{ width: `${width}%` }} />
      </>
    ),
    styles.pins
  )
}

/** An outline of what a part of the page will be like once there is something of it. */
export const Ghost: FC<GhostProps> = ({ part }) => (
  <span aria-hidden className={styles.ghost}>
    {pictures[part]}
  </span>
)
