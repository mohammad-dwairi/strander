import type { FC } from 'react'

import { Banner } from '@components/controls'
import { type CodeFiles, useCodeFiles } from '@records/codebase'
import { errorWords } from '@records/words'
import styles from './file-page.module.css'

interface FileProblemProps {
  readonly id: string
  readonly files: CodeFiles
}

/** Why an open file could not be read or saved, and what the person can do about it. */
export const FileProblem: FC<FileProblemProps> = ({ id, files }) => {
  const file = useCodeFiles(files).get(id)
  if (!file?.error) {
    return null
  }
  return (
    <div className={styles.note}>
      {file.error.code === 'code.changed' ? (
        <Banner
          kind="waiting"
          actions={[
            { name: 'Keep mine', onPress: () => void files.keepMine(id) },
            {
              name: 'Take the file’s',
              onPress: () => void files.takeTheirs(id)
            }
          ]}
        >
          {errorWords(file.error)}
        </Banner>
      ) : (
        <Banner onRetry={() => void (file.isUnsaved ? files.save(id) : files.check(id))}>
          {errorWords(file.error)}
        </Banner>
      )}
    </div>
  )
}
