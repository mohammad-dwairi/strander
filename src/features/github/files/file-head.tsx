import type { FC } from 'react'

import { Check } from '@components/controls'
import type { FileOfPullRequest } from '@ipc/types/file-of-pull-request'
import { nameOf } from '@records/codebase'
import { AddedLines } from '../lines'
import styles from './files.module.css'
import type { ViewedFiles } from './viewed-files'

interface FileHeadProps {
  readonly file: FileOfPullRequest
  readonly viewed?: ViewedFiles
}

/** Which file is on screen, how much of it was changed, and whether the person is done with it. */
export const FileHead: FC<FileHeadProps> = ({ file, viewed }) => {
  const { path, additions, deletions } = file
  const mark = viewed?.of(path)
  const name = nameOf(path)
  return (
    <header className={styles.head}>
      <p className={styles.path} title={path}>
        {/* What does not fit is left out of the folders, and never of the name. */}
        <span className={styles.folders}>{path.slice(0, -name.length)}</span>
        <span className={styles.name}>{name}</span>
      </p>
      <AddedLines additions={additions} deletions={deletions} />
      <span className={styles.end}>
        {mark === 'changed' && <span className={styles.changed}>Changed since you viewed it</span>}
        {viewed && (
          <Check
            label="Viewed"
            isLabelShown
            isSelected={mark === 'viewed'}
            onChange={(isViewed) => viewed.onMark(file, isViewed)}
          />
        )}
      </span>
    </header>
  )
}
