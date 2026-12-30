import type { FC } from 'react'

import { Dialog } from '@components/controls'
import type { GitChange } from '@ipc/types/git-change'
import { FileIcon, foldersTo, nameOf } from '@records/codebase'
import { changeWords, colourOf, countsOf, countWords, type GitTasks } from '@records/git'
import { errorWords } from '@records/words'
import git from '../git.module.css'
import { ByFolder } from './by-folder'
import styles from './rollback.module.css'

/** How many files stand below each other. More of them are listed by their folders, in a part that scrolls. */
const FEW = 7

export interface RollbackProps {
  readonly changes: readonly GitChange[]
  readonly tasks: GitTasks
  readonly onClose: () => void
}

/** Asks before files go back to the last commit, because what was changed in them is lost. */
export const Rollback: FC<RollbackProps> = ({ changes, tasks, onClose }) => {
  const count = changes.length
  const action = `Rollback ${count === 1 ? '1 file' : `${count} files`}`
  const leave = () => {
    tasks.dismiss()
    onClose()
  }
  return (
    <Dialog
      title={`${action}?`}
      action={action}
      kind="danger"
      isPending={tasks.current !== undefined}
      problem={tasks.failed && errorWords(tasks.failed.error)}
      onSubmit={() =>
        void tasks.run({ do: 'rollback', paths: changes.map(({ path }) => path) }).then((isDone) => isDone && onClose())
      }
      onClose={leave}
    >
      <p>
        What you wrote in {count === 1 ? 'it' : 'them'} since the last commit is gone. This can’t be undone.
        {changes.some(({ kind }) => kind === 'added') &&
          ' A file that is not in HEAD stays on the disk and is unversioned.'}
      </p>
      {count <= FEW ? (
        <ul className={styles.files}>
          {changes.map(({ path, kind }) => (
            <li key={path} className={styles.file}>
              <FileIcon name={nameOf(path)} />
              <span className={git.file} data-change={colourOf(kind)}>
                {nameOf(path)}
              </span>
              <span className={git.folder}>{foldersTo(path).at(-1)}</span>
              <span className={git.kind}>{changeWords[kind]}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div>
          <p className={styles.counts}>
            {countsOf(changes).map(({ colour, count }) => (
              <span key={colour} data-change={colour}>
                {count} {countWords(colour, count)}
              </span>
            ))}
          </p>
          <ByFolder changes={changes} />
        </div>
      )}
    </Dialog>
  )
}
