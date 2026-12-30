import type { CSSProperties, FC } from 'react'

import type { LabelOfPullRequest } from '@ipc/types/label-of-pull-request'
import styles from './labels.module.css'

interface LabelsProps {
  readonly labels: readonly LabelOfPullRequest[]
}

/** The labels of a pull request, in the colours that they have on GitHub. */
export const Labels: FC<LabelsProps> = ({ labels }) =>
  labels.length > 0 && (
    <ul aria-label="Labels" className={styles.labels}>
      {labels.map(({ name, color }) => (
        <li
          key={name}
          className={styles.label}
          // The core lets six digits through and nothing else.
          style={color ? ({ '--label': `#${color}` } as CSSProperties) : undefined}
        >
          {name}
        </li>
      ))}
    </ul>
  )
