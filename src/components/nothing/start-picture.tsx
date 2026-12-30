import type { FC, ReactNode } from 'react'

import styles from './start-picture.module.css'

/** What a card can begin. */
export type StartOf = 'project' | 'workspace' | 'agent' | 'document' | 'canvas' | 'tracker' | 'code' | 'note'

type Rect = readonly [x: number, y: number, width: number, height?: number]

const box = ([x, y, width, height]: Rect, isKind = false) => (
  <rect
    key={`${x} ${y}`}
    data-kind={isKind || undefined}
    x={x}
    y={y}
    width={width}
    height={height}
    rx={6}
    className={styles.box}
  />
)

/** A line of text, or one in the colour of the picture. */
const line = ([x, y, width, height = 5]: Rect, isKind = false) => (
  <rect
    key={`${x} ${y} line`}
    data-kind={isKind || undefined}
    x={x}
    y={y}
    width={width}
    height={height}
    rx={2.5}
    className={styles.line}
  />
)

const pictures: Record<StartOf, ReactNode> = {
  project: (
    <>
      <path d="M260 18H52a14 14 0 0 0-14 14V46" className={styles.strand} />
      {box([20, 46, 130, 70])}
      <rect x="32" y="57" width="18" height="18" rx="5" className={styles.mark} />
      {[line([58, 63, 62, 6]), line([32, 84, 90])]}
    </>
  ),
  workspace: (
    <>
      <path d="M260 16H48a14 14 0 0 0-14 14V56" className={styles.strand} />
      <path d="M260 27H120a14 14 0 0 0-14 14V56" className={styles.strand} />
      <path d="M260 38H192a14 14 0 0 0-14 14V56" className={styles.strand} />
      {[box([20, 56, 58, 60]), box([92, 56, 58, 60]), box([164, 56, 58, 60])]}
      {[line([30, 68, 30]), line([102, 68, 36]), line([174, 68, 28])]}
    </>
  ),
  agent: (
    <>
      {box([24, 24, 108, 90])}
      {[line([36, 38, 60, 6]), line([36, 54, 80]), line([36, 66, 70], true), line([36, 78, 52], true)]}
      <path d="M132 69H176" className={styles.strand} />
      <path
        transform="translate(172 44) scale(3)"
        d="M3 5.5A1.5 1.5 0 0 1 4.5 4h7A1.5 1.5 0 0 1 13 5.5v5a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 10.5zM8 4V2M6 7.5v1M10 7.5v1"
        className={styles.agent}
      />
    </>
  ),
  document: (
    <>
      {box([66, 16, 108, 100])}
      {[line([80, 30, 58, 8], true), line([80, 48, 80]), line([80, 59, 72])]}
      {[line([80, 76, 40, 6], true), line([80, 89, 78])]}
    </>
  ),
  canvas: (
    <>
      <path d="M100 34H140M172 48V62" className={styles.join} />
      {[box([36, 20, 64, 28], true), box([140, 20, 64, 28], true), box([140, 62, 64, 28], true)]}
    </>
  ),
  tracker: (
    <>
      {[38, 94, 150].map((x) => (
        <rect key={x} x={x} y="16" width="50" height="100" rx="6" className={styles.column} />
      ))}
      {[box([43, 24, 40, 19]), box([43, 48, 40, 19]), box([43, 72, 40, 19])]}
      {[box([99, 24, 40, 19], true), box([99, 48, 40, 19]), box([155, 24, 40, 19])]}
    </>
  ),
  code: (
    <>
      {box([44, 18, 152, 100])}
      {[line([58, 32, 30], true), line([94, 32, 50]), line([70, 46, 64])]}
      {[line([70, 60, 24], true), line([100, 60, 60]), line([58, 74, 40])]}
    </>
  ),
  note: (
    <>
      <rect x="32" y="18" width="18" height="18" rx="5" className={styles.mark} />
      {[line([58, 24, 70, 6]), box([32, 46, 176, 40], true), line([46, 58, 90, 6], true), line([46, 71, 120])]}
      {[line([32, 100, 80]), line([124, 100, 84])]}
    </>
  )
}

export interface StartPictureProps {
  readonly of: StartOf
}

/** What a card begins, in small. */
export const StartPicture: FC<StartPictureProps> = ({ of }) => (
  <svg aria-hidden viewBox="0 0 240 96" preserveAspectRatio="xMidYMid slice" data-of={of} className={styles.picture}>
    {pictures[of]}
  </svg>
)
