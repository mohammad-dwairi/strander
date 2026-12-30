import type { FC } from 'react'

import styles from './history-panel.module.css'

/** What a repository without a commit shows: an outline of its history, and how that begins. */
export const NoCommits: FC = () => (
  <section aria-label="Commits" className={styles.none}>
    <svg aria-hidden width="40" height="84">
      <path d="M12 12V72M12 30C12 44 32 36 32 50V72" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="42" r="5" />
      <circle cx="32" cy="60" r="5" />
    </svg>
    <h3>No commits yet</h3>
    <p>Your first commit starts the history. Write its message in Commit, at the left.</p>
  </section>
)
