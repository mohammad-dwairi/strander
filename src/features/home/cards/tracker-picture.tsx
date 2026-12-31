import type { FC } from 'react'

/** The columns of the board: how many tickets are in each, and whether those are done. */
const columns = [{ tickets: 3 }, { tickets: 2 }, { tickets: 1, isDone: true }]

/** A tracker from far away: a board whose tickets go from column to column until they are done. */
export const TrackerPicture: FC = () => (
  <svg viewBox="0 0 240 100" fill="none" strokeLinecap="round" strokeLinejoin="round">
    {columns.map(({ tickets, isDone }, column) => (
      <g key={column} transform={`translate(${29 + column * 63} 0)`}>
        <rect x="0.5" y="2" width="56" height="96" rx="6" fill="var(--bg-panel)" stroke="var(--line-control)" />
        <path d="M8 10H24" stroke="var(--kind-tracker)" strokeWidth="2.5" />
        {Array.from({ length: tickets }, (_, at) => (
          <g key={at} transform={`translate(5.5 ${18 + at * 26})`}>
            <rect
              width="46"
              height="21"
              rx="4"
              fill={isDone ? 'var(--kind-tracker)' : undefined}
              fillOpacity="0.2"
              stroke="var(--kind-tracker)"
            />
            {isDone ? (
              <path d="M18 11L21.5 14.5L28 7.5" stroke="var(--kind-tracker)" strokeWidth="2" />
            ) : (
              <>
                <path d="M7 8H28" stroke="var(--line-field)" strokeWidth="1.5" />
                <circle cx="38" cy="13" r="3" fill="var(--kind-tracker)" fillOpacity="0.5" />
              </>
            )}
          </g>
        ))}
      </g>
    ))}
  </svg>
)
