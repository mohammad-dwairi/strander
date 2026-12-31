import type { FC } from 'react'

/** A canvas from far away: shapes with lines between them. */
export const CanvasPicture: FC = () => (
  <svg viewBox="0 0 200 100" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M72 28h34M146 42v18M106 74H72" />
    <g stroke="var(--kind-canvas)">
      <rect x="20" y="14" width="52" height="28" rx="5" />
      <rect x="106" y="14" width="80" height="28" rx="5" />
      <rect x="106" y="60" width="80" height="28" rx="5" />
      <rect x="20" y="60" width="52" height="28" rx="14" />
    </g>
  </svg>
)
