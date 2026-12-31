import type { FC } from 'react'

/** A scratch from far away: a loose note, written by hand with a pencil. */
export const ScratchPicture: FC = () => (
  <svg viewBox="0 0 240 100" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <g transform="rotate(-3 118 50)">
      <path
        d="M73 7H157A5 5 0 0 1 162 12V75L144 93H73A5 5 0 0 1 68 88V12A5 5 0 0 1 73 7Z"
        fill="var(--bg-panel)"
        stroke="var(--kind-scratch)"
      />
      <path
        d="M162 75H149A5 5 0 0 0 144 80V93Z"
        fill="var(--kind-scratch)"
        fillOpacity="0.2"
        stroke="var(--kind-scratch)"
      />
      <path
        d="M80 31c4-9 8-9 7-2s5 6 8-1 7-5 6 1 6 5 9-1 7-5 6 1 6 4 10-1"
        stroke="var(--kind-scratch)"
        strokeWidth="2"
      />
      <path d="M80 52c3-6 7-6 6 0s6 4 9-1 6-4 6 1 5 4 9-1" stroke="var(--line-field)" strokeWidth="1.75" />
      <path d="M80 72c3-6 7-6 6 0s6 4 9-1 5-3 6 0" stroke="var(--line-field)" strokeWidth="1.75" />
    </g>
    <g transform="translate(116 51) rotate(-42)" fill="var(--bg-panel)" stroke="var(--kind-scratch)" strokeWidth="1.5">
      <path d="M0 0L11 -5H62A3 3 0 0 1 65 -2V2A3 3 0 0 1 62 5H11Z" />
      <path d="M11 -5V5M55 -5V5" />
      <path d="M0 0L4 -1.8V1.8Z" fill="var(--kind-scratch)" />
    </g>
  </svg>
)
