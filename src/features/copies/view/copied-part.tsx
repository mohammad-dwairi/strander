import type { CSSProperties, FC, ReactNode } from 'react'

import styles from './copy-view.module.css'

/** The heights that a page of HTML can have in a copy, in pixels. */
const [LOWEST, HIGHEST] = [200, 6000]

export interface CopiedPartProps {
  readonly href: string
  /** The day of the copy, in words. */
  readonly date: string
  /** How high it is when it is a page of HTML. */
  readonly height: number
  readonly onHeight: (height: number) => void
  readonly children: ReactNode
}

/** What a document shows of Strander, as it is in a copy: with the day, because it never changes after that. */
export const CopiedPart: FC<CopiedPartProps> = ({ href, date, height, onHeight, children }) => (
  <div data-copied={href} style={{ '--page-height': `${height}px` } as CSSProperties}>
    {children}
    <div className={styles.below}>
      <p>As of {date}</p>
      <label data-only-here className={styles.height}>
        Height
        <input
          type="range"
          min={LOWEST}
          max={HIGHEST}
          step={40}
          value={height}
          onChange={({ target }) => onHeight(+target.value)}
        />
      </label>
    </div>
  </div>
)
