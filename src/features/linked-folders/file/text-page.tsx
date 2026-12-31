import { type FC, type ReactNode, useState } from 'react'

import { type CodeMenu, CodeView } from '@components/code'
import { Banner } from '@components/controls'
import { FileProblem, MenuOfCode } from '@features/code'
import type { CommandError } from '@ipc/types/command-error'
import { codeTabId, nameOf, useApps, useOpenFile } from '@records/codebase'
import type { LinkedFilePageProps } from './linked-file-page'
import styles from './linked-file-page.module.css'
import { isNoText } from './no-text'

interface TextPageProps extends Pick<LinkedFilePageProps, 'folder' | 'path' | 'of' | 'files' | 'onOpenIn'> {
  /** What stands there for a file that is no text, or too long a one. */
  readonly otherwise: (error?: CommandError) => ReactNode
}

/** Nothing stands beside the lines that Git would tell of. */
const noGit = { onChange: () => {}, onCommit: () => {}, onBlame: () => {} }

/** A text file of a linked folder, which is read and written in the same place. No Git is asked about it. */
export const TextPage: FC<TextPageProps> = ({ folder, path, of, files, onOpenIn, otherwise }) => {
  const id = codeTabId({ codebaseId: folder.id, path })
  const file = useOpenFile(files, folder, path)
  const editor = file?.editor
  const [menu, setMenu] = useState<CodeMenu>()
  const { data: apps = [] } = useApps()
  const closeMenu = () => setMenu(undefined)
  if (isNoText(file)) {
    return otherwise(file?.error)
  }
  return (
    <article aria-label={nameOf(path)} className={styles.page}>
      <FileProblem id={id} files={files} />
      {editor && !file.canWrite && (
        <div className={styles.note}>
          <Banner kind="info">
            You can read this file here and not change it: it is locked, or its lines do not all end the same way.
          </Banner>
        </div>
      )}
      {editor && <CodeView editor={editor} beside={{ ...noGit, onMenu: setMenu, onMoved: closeMenu }} />}
      {menu?.text && (
        <MenuOfCode
          id={id}
          files={files}
          path={path}
          menu={menu}
          folder={of}
          onOpenIn={onOpenIn}
          hasApps={apps.length > 0}
          onClose={closeMenu}
        />
      )}
    </article>
  )
}
