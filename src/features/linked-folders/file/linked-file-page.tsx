import { type FC, useState } from 'react'

import { type CodeMenu, CodeView } from '@components/code'
import { Banner } from '@components/controls'
import { FileProblem, MenuOfCode } from '@features/code'
import type { LinkedFolderOfProject } from '@ipc/types/linked-folder-of-project'
import { type CodeFiles, codeTabId, nameOf, useApps, useOpenFile } from '@records/codebase'
import styles from './linked-file-page.module.css'

export interface LinkedFilePageProps {
  readonly folder: LinkedFolderOfProject
  readonly path: string
  readonly files: CodeFiles
  /** Opens the file in the app with that identifier. */
  readonly onOpenIn: (app: string) => void
}

/** Nothing stands beside the lines that Git would tell of. */
const noGit = { onChange: () => {}, onCommit: () => {}, onBlame: () => {} }

/** A text file of a linked folder, which is read and written in the same place. No Git is asked about it. */
export const LinkedFilePage: FC<LinkedFilePageProps> = ({ folder, path, files, onOpenIn }) => {
  const id = codeTabId({ codebaseId: folder.id, path })
  const file = useOpenFile(files, folder, path)
  const editor = file?.editor
  const [menu, setMenu] = useState<CodeMenu>()
  const { data: apps = [] } = useApps()
  const closeMenu = () => setMenu(undefined)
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
          onOpenIn={onOpenIn}
          hasApps={apps.length > 0}
          onClose={closeMenu}
        />
      )}
    </article>
  )
}
