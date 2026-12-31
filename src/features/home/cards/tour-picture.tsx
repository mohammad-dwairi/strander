import type { FC } from 'react'

/** Where the steps after the open one are, and how long their titles are. */
const later = [
  { y: 57, width: 40 },
  { y: 73, width: 31 },
  { y: 89, width: 45 }
]

/** The lines of code: how far in each begins, and how long it is. */
const code = [
  { x: 0, width: 38 },
  { x: 7, width: 56 },
  { x: 7, width: 44 },
  { x: 14, width: 52 },
  { x: 14, width: 34 },
  { x: 7, width: 48 },
  { x: 7, width: 26 },
  { x: 0, width: 12 }
]

/** The first and the last line that the open step is about. */
const lit = { from: 2, to: 4 }

const LINE = 11

const topOf = (line: number) => 11 + line * LINE

/** A tour from far away: its steps along a way, and a strand from the open one to the lines that it explains. */
export const TourPicture: FC = () => (
  <svg viewBox="0 0 240 100" fill="none">
    <path d="M14 20V89" stroke="var(--line-control)" strokeWidth="1.5" />
    <rect x="4" y="5" width="92" height="40" rx="6" fill="var(--bg-panel)" stroke="var(--line-control)" />
    <circle cx="14" cy="17" r="5" fill="var(--kind-tour)" />
    <g fill="var(--line-field)">
      <rect x="26" y="15" width="48" height="4" rx="2" />
      <g fillOpacity="0.5">
        <rect x="26" y="26" width="60" height="3" rx="1.5" />
        <rect x="26" y="34" width="42" height="3" rx="1.5" />
        {later.map(({ y, width }) => (
          <rect key={y} x="26" y={y - 1.5} width={width} height="3" rx="1.5" />
        ))}
      </g>
    </g>
    {later.map(({ y }) => (
      <circle key={y} cx="14" cy={y} r="4.25" fill="var(--bg-card)" stroke="var(--line-field)" strokeWidth="1.5" />
    ))}
    <rect x="124" y="1" width="112" height="98" rx="6" fill="var(--bg-panel)" stroke="var(--line-control)" />
    <rect
      x="124"
      y={topOf(lit.from) - 4}
      width="112"
      height={(lit.to - lit.from + 1) * LINE}
      fill="var(--kind-tour)"
      fillOpacity="0.16"
    />
    {code.map(({ x, width }, line) => {
      const isLit = line >= lit.from && line <= lit.to
      return (
        <rect
          key={line}
          x={136 + x}
          y={topOf(line)}
          width={width}
          height="3"
          rx="1.5"
          fill={isLit ? 'var(--kind-tour)' : 'var(--line-field)'}
          fillOpacity={isLit ? 1 : 0.4}
        />
      )
    })}
    <path
      d={`M96 17C112 17 108 ${topOf(lit.from) + 12.5} 124 ${topOf(lit.from) + 12.5}`}
      stroke="var(--kind-tour)"
      strokeWidth="1.5"
    />
    <path
      d={`M124 ${topOf(lit.from) - 4}v${(lit.to - lit.from + 1) * LINE}`}
      stroke="var(--kind-tour)"
      strokeWidth="2.5"
    />
  </svg>
)
