import type { FC } from 'react'

import { type LargeIconName, largePaths } from './icon'

interface LargeIconProps {
  readonly name: LargeIconName
}

/** The same for the bars around the panels. */
export const LargeIcon: FC<LargeIconProps> = ({ name }) => (
  <svg
    aria-hidden
    width="20"
    height="20"
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={largePaths[name]} />
  </svg>
)
