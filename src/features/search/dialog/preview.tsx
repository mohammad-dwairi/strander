import type { FC } from 'react'

import { type CodePlace, CodePreview } from '@components/code'
import { Marked } from '@components/lists'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { nameOf, useCodeText } from '@records/codebase'
import { errorWords } from '@records/words'
import styles from '../results/search-dialog.module.css'

interface PreviewProps {
  readonly codebase: CodebaseOfProject
  readonly path: string
  readonly place: CodePlace
}

/** The lines around what was found, as the disk has them. */
export const Preview: FC<PreviewProps> = ({ codebase, path, place }) => {
  const { data, error } = useCodeText(codebase, path)
  return (
    <section aria-label="Preview" className={styles.preview}>
      <h2 className={styles.path}>
        <Marked text={path} marks={[]} />
      </h2>
      {error && <p className={styles.nothing}>{errorWords(error)}</p>}
      {/* The text of the file before stays without its mark, which is of another one. */}
      {data?.path === path && <CodePreview name={nameOf(path)} text={data.text} place={place} />}
    </section>
  )
}
