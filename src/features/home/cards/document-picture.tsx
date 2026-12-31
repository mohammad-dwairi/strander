import type { FC } from 'react'

/** The points of the list on the sheet: how long the words of each are. */
const points = [38, 30, 34]

/** A document from far away: a sheet with a corner folded, on another one. */
export const DocumentPicture: FC = () => (
  <svg viewBox="0 0 240 100" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <rect
      x="88"
      y="7"
      width="72"
      height="88"
      rx="5"
      fill="var(--bg-panel)"
      stroke="var(--line-control)"
      transform="rotate(7 124 51)"
    />
    <path
      d="M85 2H137L155 20V93A5 5 0 0 1 150 98H85A5 5 0 0 1 80 93V7A5 5 0 0 1 85 2Z"
      fill="var(--bg-panel)"
      stroke="var(--kind-document)"
    />
    <path
      d="M137 2V15A5 5 0 0 0 142 20H155Z"
      fill="var(--kind-document)"
      fillOpacity="0.2"
      stroke="var(--kind-document)"
    />
    <path d="M91 27L97 12L103 27M93.2 22H100.8" stroke="var(--kind-document)" strokeWidth="2" />
    <path d="M91 39H143M91 47H130" stroke="var(--line-field)" strokeWidth="1.5" />
    {points.map((width, at) => (
      <g key={at} transform={`translate(0 ${61 + at * 12})`}>
        <circle cx="93" cy="0" r="2" fill="var(--kind-document)" />
        <path d={`M101 0h${width}`} stroke="var(--line-field)" strokeWidth="1.5" />
      </g>
    ))}
  </svg>
)
