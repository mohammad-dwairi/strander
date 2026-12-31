import type { FC } from 'react'

import { Dialog } from '@components/controls'
import type { GitChange } from '@ipc/types/git-change'
import { countsOf, countWords, type GitTasks } from '@records/git'
import { count, errorWords } from '@records/words'
import { NameOfChange } from '../changed-file'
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
  const action = `Rollback ${count(changes.length, 'file')}`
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
      problem={errorWords(tasks.failed?.error)}
      onSubmit={() =>
        void tasks.run({ do: 'rollback', paths: changes.map(({ path }) => path) }).then((isDone) => isDone && onClose())
      }
      onClose={leave}
    >
      <p>
        What you wrote in {changes.length === 1 ? 'it' : 'them'} since the last commit is gone. This can’t be undone.
        {changes.some(({ kind }) => kind === 'added') &&
          ' A file that is not in HEAD stays on the disk and is unversioned.'}
      </p>
      {changes.length <= FEW ? (
        <ul className={styles.files}>
          {changes.map((change) => (
            <li key={change.path} className={styles.file}>
              <NameOfChange change={change} />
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
