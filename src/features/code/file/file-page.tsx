import { type FC, type ReactNode, useEffect, useState } from 'react'

import { ChangePopover, type CodeMenu, CodeView, type Point, type ShownChange } from '@components/code'
import { Banner } from '@components/controls'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { TourCode } from '@ipc/types/tour-code'
import { codebaseName, type CodeFiles, codeTabId, nameOf, useApps, useCodebases, useOpenFile } from '@records/codebase'
import { useCommitted, useGitState } from '@records/git'
import { errorWords } from '@records/words'
import styles from './file-page.module.css'
import { FileProblem } from './file-problem'
import { MenuOfCode } from './menu-of-code'
import { useBlamed } from './use-blamed'

export interface FilePageProps {
  readonly codebase: CodebaseOfProject
  readonly path: string
  readonly files: CodeFiles
  /** Opens what was changed in the file. */
  readonly onShowDiff: () => void
  /** Shows the commit with that hash. */
  readonly onShowCommit: (commit: string) => void
  /** Opens the file in the app with that identifier. */
  readonly onOpenIn: (app: string) => void
  /** What else can be done with lines, as items of their menu. */
  readonly forLines?: (code: TourCode) => ReactNode
}

/** A file of a codebase, which is read and written in the same place. While it is on screen it follows the disk. */
export const FilePage: FC<FilePageProps> = ({
  codebase,
  path,
  files,
  onShowDiff,
  onShowCommit,
  onOpenIn,
  forLines
}) => {
  const id = codeTabId({ codebaseId: codebase.id, path })
  const file = useOpenFile(files, codebase, path)
  const git = useGitState(codebase)
  const head = git.data?.head
  // A new file has no line that was there before, so none is marked.
  const { data: before } = useCommitted(codebase, path, head)
  const editor = file?.editor
  useEffect(() => editor?.compare(before ?? undefined), [editor, before])

  const blame = useBlamed(codebase, path, file, head, before)

  const [shown, setShown] = useState<{ change: ShownChange; at: Point }>()
  const [menu, setMenu] = useState<CodeMenu>()
  const { data: apps = [] } = useApps()
  const { data: codebases = [] } = useCodebases(codebase.workspaceId, codebase.projectId)
  const of = codebases.find(({ id }) => id === codebase.id)
  const closeMenu = () => setMenu(undefined)

  return (
    <article aria-label={nameOf(path)} className={styles.page}>
      <FileProblem id={id} files={files} />
      {blame.error && (
        <div className={styles.note}>
          <Banner onRetry={() => void blame.refetch()}>{errorWords(blame.error)}</Banner>
        </div>
      )}
      {file?.editor && !file.canWrite && (
        <div className={styles.note}>
          <Banner kind="info">
            You can read this file here and not change it: it is locked, or its lines do not all end the same way.
          </Banner>
        </div>
      )}
      {editor && (
        <CodeView
          editor={editor}
          beside={{
            onChange: (change, at) => setShown({ change, at }),
            onMenu: setMenu,
            onMoved: () => {
              setShown(undefined)
              setMenu(undefined)
            },
            onCommit: onShowCommit,
            onBlame: () => files.switchBlame(id)
          }}
        />
      )}
      {shown && (
        <ChangePopover name={nameOf(path)} {...shown} onShowDiff={onShowDiff} onClose={() => setShown(undefined)} />
      )}
      {menu && (menu.text || before != null) && (
        <MenuOfCode
          id={id}
          files={files}
          path={path}
          menu={menu}
          head={head}
          before={before}
          onShowDiff={onShowDiff}
          onOpenIn={onOpenIn}
          forLines={forLines}
          folder={of && codebaseName(of)}
          hasApps={apps.length > 0}
          onClose={closeMenu}
        />
      )}
    </article>
  )
}
