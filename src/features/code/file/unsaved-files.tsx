import type { FC } from 'react'

import { type CodeFiles, nameOf, useCodeFiles } from '@records/codebase'
import styles from './file-page.module.css'

interface UnsavedFilesProps {
  readonly files: CodeFiles
}

/** Names the files that could not be saved, also when they are not on screen. */
export const UnsavedFiles: FC<UnsavedFilesProps> = ({ files }) => {
  const failed = [...useCodeFiles(files).values()].filter(({ isUnsaved, error }) => isUnsaved && error)
  if (failed.length === 0) {
    return null
  }
  return (
    <span data-unsaved className={styles.unsaved}>
      Not saved: {failed.map(({ path }) => nameOf(path)).join(', ')}
    </span>
  )
}
