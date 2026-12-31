import type { FC } from 'react'

/** The columns of the chart: how high each is. */
const columns = [16, 26, 21, 36]

/** A page from far away: a window of a browser with charts in it, because a page shows what a text cannot. */
export const PagePicture: FC = () => (
  <svg viewBox="0 0 240 100" fill="none">
    <rect x="35" y="2" width="170" height="96" rx="6" fill="var(--bg-panel)" stroke="var(--kind-page)" />
    <path d="M35 17H205" stroke="var(--kind-page)" />
    <g fill="var(--kind-page)">
      <circle cx="44" cy="9.5" r="2" />
      <circle cx="51" cy="9.5" r="2" />
      <circle cx="58" cy="9.5" r="2" />
    </g>
    <path d="M49 28V84H121" stroke="var(--line-field)" strokeLinecap="round" />
    <path d="M52 76L66 62L79 67L95 45L106 50L119 33V84H52Z" fill="var(--kind-page)" fillOpacity="0.16" />
    <path
      d="M52 76L66 62L79 67L95 45L106 50L119 33"
      stroke="var(--kind-page)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="119" cy="33" r="3" fill="var(--kind-page)" />
    <path d="M137 84H193" stroke="var(--line-field)" strokeLinecap="round" />
    {columns.map((height, at) => (
      <rect
        key={at}
        x={140 + at * 13}
        y={84 - height}
        width="9"
        height={height}
        rx="1.5"
        fill="var(--kind-page)"
        fillOpacity={at === columns.length - 1 ? 1 : 0.4}
      />
    ))}
  </svg>
)
