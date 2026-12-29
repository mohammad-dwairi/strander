import type { FC } from 'react'

import styles from '../results/search-dialog.module.css'

export interface SearchFooterProps {
  /** What is looked through, in words. */
  readonly scope: string
  /** Whether a workspace is chosen, which can open in a window of its own. */
  readonly isWorkspace: boolean
}

/** The keys of the search, and where it looks. */
export const SearchFooter: FC<SearchFooterProps> = ({ scope, isWorkspace }) => (
  <footer className={styles.footer}>
    <span>
      <kbd>↑</kbd> <kbd>↓</kbd> Choose
    </span>
    <span>
      <kbd>↩</kbd> Open
    </span>
    {isWorkspace && (
      <span>
        <kbd>⌘↩</kbd> Open in new window
      </span>
    )}
    <span className={styles.scope}>In {scope}</span>
  </footer>
)
