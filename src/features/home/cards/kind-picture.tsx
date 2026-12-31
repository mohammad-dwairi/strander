import type { FC } from 'react'

import type { PinnedKind } from '@ipc/types/pinned-kind'
import styles from './cards.module.css'
import { TourPicture } from './tour-picture'

interface KindPictureProps {
  readonly kind: PinnedKind
}

/** How long the lines of a text are, in parts of a hundred. */
const lines = [62, 96, 88, 92, 54, 90, 70]

/** What a kind of thing looks like from far away. It shows nothing of what is in it. */
export const KindPicture: FC<KindPictureProps> = ({ kind }) => {
  if (kind === 'canvas') {
    return (
      <span aria-hidden className={styles.picture}>
        <svg viewBox="0 0 200 100" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M72 28h34M146 42v18M106 74H72" />
          <g stroke="var(--kind-canvas)">
            <rect x="20" y="14" width="52" height="28" rx="5" />
            <rect x="106" y="14" width="80" height="28" rx="5" />
            <rect x="106" y="60" width="80" height="28" rx="5" />
            <rect x="20" y="60" width="52" height="28" rx="14" />
          </g>
        </svg>
      </span>
    )
  }
  if (kind === 'tracker') {
    return (
      <span aria-hidden className={styles.picture}>
        <svg viewBox="0 0 200 100" fill="var(--line-field)" fillOpacity="0.4">
          {[0, 1, 2].map((column) => (
            <g key={column} transform={`translate(${column * 68} 0)`}>
              <rect width="64" height={[22, 30, 18][column]} rx="4" />
              <rect y={[28, 36, 24][column]} width="64" height={[30, 18, 26][column]} rx="4" />
              {column !== 1 && <rect y={[64, 0, 56][column]} width="64" height="20" rx="4" />}
            </g>
          ))}
        </svg>
      </span>
    )
  }
  if (kind === 'tour') {
    return (
      <span aria-hidden className={styles.picture}>
        <TourPicture />
      </span>
    )
  }
  return (
    <span aria-hidden className={styles.picture}>
      {lines.map((width, at) => (
        <i key={at} style={{ width: `${width}%` }} />
      ))}
    </span>
  )
}
