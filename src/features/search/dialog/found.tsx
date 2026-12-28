import type { FC } from 'react'

import { Marked } from '@components/lists'
import type { Result } from '../results'
import styles from '../results/search-dialog.module.css'

interface FoundProps {
  readonly result: Result
}

/** What was found, in a row. */
export const Found: FC<FoundProps> = ({ result }) => {
  const { icon, name, nameMarks = [], project } = result
  return (
    <>
      {icon}
      {name && (
        <span className={styles.name}>
          <Marked text={name} marks={nameMarks} />
        </span>
      )}
      <span className={styles.text}>
        <Marked text={result.text} marks={result.marks} />
      </span>
      <span className={styles.where}>
        <Marked text={result.where} marks={result.whereMarks} />
      </span>
      {project && (
        <span className={styles.project}>
          <Marked text={project} marks={[]} />
        </span>
      )}
    </>
  )
}
