import type { FC } from 'react'

import { Banner } from '@components/controls'
import type { CommandError } from '@ipc/types/command-error'
import type { LinkedFilePlace } from '@ipc/types/linked-file-place'
import { type CodeFiles, nameOf } from '@records/codebase'
import { isImage } from '@records/linked-folder'
import { ImagePage } from './image-page'
import styles from './linked-file-page.module.css'
import { OtherPage } from './other-page'
import { TextPage } from './text-page'

export interface LinkedFilePageProps extends LinkedFilePlace {
  /** The name of the linked folder. */
  readonly of: string
  readonly files: CodeFiles
  /** Opens a text in the app with that identifier, at the line of the cursor. */
  readonly onOpenIn: (app: string) => void
  /** Opens any file in the app with that identifier. */
  readonly onOpen: (app: string) => void
  /** Shows another file of the same folder in the place of this one. */
  readonly onInstead: (path: string) => void
  /** Why no app took the file. */
  readonly problem?: string
  readonly onDismiss: () => void
}

/** A file of a linked folder: a text is written here, an image is shown, and anything else opens in another app. */
export const LinkedFilePage: FC<LinkedFilePageProps> = ({ problem, onDismiss, onInstead, onOpen, ...file }) => {
  const { folder, path } = file
  const other = (error?: CommandError) => <OtherPage folder={folder} path={path} error={error} onOpen={onOpen} />
  return (
    <div className={styles.page}>
      {problem && (
        <div className={styles.note}>
          <Banner onDismiss={onDismiss}>{problem}</Banner>
        </div>
      )}
      {isImage(nameOf(path)) ? (
        <ImagePage folder={folder} path={path} onInstead={onInstead} otherwise={other()} />
      ) : (
        <TextPage {...file} otherwise={other} />
      )}
    </div>
  )
}
