import type { FC } from 'react'

import own from './reminders.module.css'

/** The ring before a reminder. It closes in mint and gets its check when that is done. */
export const DoneRing: FC<{ readonly isDone: boolean }> = ({ isDone }) => (
  <svg aria-hidden width={16} height={16} viewBox="0 0 16 16" className={own.ring}>
    <circle cx={8} cy={8} r={7.25} />
    {isDone && (
      <g>
        <circle cx={8} cy={8} r={7.25} pathLength={1} transform="rotate(-90 8 8)" />
        <path d="M5 8.2l2 2 4-4.4" pathLength={1} />
      </g>
    )}
  </svg>
)
