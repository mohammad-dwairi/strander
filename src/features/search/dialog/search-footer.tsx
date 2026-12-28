import type { FC } from 'react'

import styles from '../results/search-dialog.module.css'

export interface SearchFooterProps {
  /** What is looked through, in words. */
  readonly scope: string
}

/** The keys of the search, and where it looks. */
export const SearchFooter: FC<SearchFooterProps> = ({ scope }) => (
  <footer className={styles.footer}>
    <span>
      <kbd>↑</kbd> <kbd>↓</kbd> Choose
    </span>
    <span>
      <kbd>↩</kbd> Open
    </span>
    <span className={styles.scope}>In {scope}</span>
  </footer>
)
