import type { FC } from 'react'
import { VisuallyHidden } from 'react-aria-components'

import { type CodeFiles, type OpenFile, useCodeFiles } from '@records/codebase'
import styles from './file-page.module.css'

interface FileStateProps {
  readonly id: string
  readonly files: CodeFiles
}

/** Whether what is typed in a file is saved. Of one that is only read there is nothing to say. That it is saved
 * is seen at the bottom of the window, and here it is only read out. */
export const FileState: FC<FileStateProps> = ({ id, files }) => {
  const file = useCodeFiles(files).get(id)
  const words = file && stateWords(file)
  return (
    <span role="status" className={styles.state}>
      {words === 'Saved' ? <VisuallyHidden elementType="span">{words}</VisuallyHidden> : words}
    </span>
  )
}

const stateWords = ({ isChanged, isUnsaved, isSaving, error }: OpenFile) => {
  if (isUnsaved && error) {
    return 'Not saved'
  }
  if (isUnsaved || isSaving) {
    return 'Saving'
  }
  return isChanged ? 'Saved' : ''
}
