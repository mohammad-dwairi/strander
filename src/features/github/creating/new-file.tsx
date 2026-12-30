import { type FC, useState } from 'react'
import { Button } from 'react-aria-components'

import { DiffView } from '@components/code'
import { Icon } from '@components/controls'
import { GitError, gitStyles } from '@features/git'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { FileOfPullRequest } from '@ipc/types/file-of-pull-request'
import { FileIcon, foldersTo, nameOf } from '@records/codebase'
import { colourOf } from '@records/git'
import { usePullRequestFile } from '@records/pull-request'
import { AddedLines } from '../lines'
import styles from './new-pull-request.module.css'

interface NewFileProps {
  readonly codebase: CodebaseOfProject
  readonly branch: string
  readonly into: string
  readonly base: string
  readonly head: string
  readonly file: FileOfPullRequest
}

/** Where a file is, and what happened to it when it was not only changed. */
const aboutWords = ({ path, pathBefore, kind }: FileOfPullRequest) =>
  [
    foldersTo(path).at(-1),
    kind === 'added' && 'new',
    kind === 'removed' && 'deleted',
    pathBefore && `was ${nameOf(pathBefore) === nameOf(path) ? pathBefore : nameOf(pathBefore)}`
  ]
    .filter(Boolean)
    .join(', ')

/** A file that a pull request would change. Pressed, it shows what it changes there. */
export const NewFile: FC<NewFileProps> = ({ codebase, branch, into, base, head, file }) => {
  const [isOpen, setOpen] = useState(false)
  const { data, error, refetch } = usePullRequestFile(codebase, { base, head }, isOpen ? file : undefined)
  const { path, kind, additions, deletions } = file
  return (
    <li>
      <Button aria-expanded={isOpen} className={styles.file} onPress={() => setOpen(!isOpen)}>
        <Icon name={isOpen ? 'chevron-down' : 'chevron-right'} />
        <FileIcon name={nameOf(path)} />
        <span className={`${gitStyles.file} ${styles.name}`} data-change={colourOf(kind)}>
          {nameOf(path)}
        </span>
        <span className={styles.about} title={path}>
          {aboutWords(file)}
        </span>
        <AddedLines additions={additions} deletions={deletions} isPlain />
      </Button>
      {isOpen && error && (
        <div className={styles.problem}>
          <GitError error={error} actions={[{ name: 'Try again', onPress: () => void refetch() }]} />
        </div>
      )}
      {isOpen && !error && !data && <p className={styles.asking}>Asking GitHub…</p>}
      {isOpen && data && (
        <div className={styles.diff}>
          <DiffView
            name={nameOf(path)}
            before={data.before ?? ''}
            now={data.after ?? ''}
            sides={{ before: into, now: branch }}
          />
        </div>
      )}
    </li>
  )
}
