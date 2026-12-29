import type { FC } from 'react'

import { DiffView } from '@components/code'
import { Button, Buttons } from '@components/controls'
import { GitError, gitStyles as styles } from '@features/git'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { type CodeFiles, nameOf } from '@records/codebase'
import { FileProblem } from '../file'
import { useChanges } from './use-changes'

export interface ChangesPageProps {
  readonly codebase: CodebaseOfProject
  readonly path: string
  readonly files: CodeFiles
  /** Opens the file itself. */
  readonly onOpen: () => void
}

/**
 * What was changed in a file since the last commit. It is the open file, so a change that is put back here is a step of its
 * text like any other: it is saved on the state that was read, and can be undone here and there.
 */
export const ChangesPage: FC<ChangesPageProps> = ({ codebase, path, files, onOpen }) => {
  const { id, before, now, isGone, rollback, hasRolledBack, error, isRead, isUnchanged } = useChanges(
    codebase,
    path,
    files
  )
  return (
    <article aria-label={`Changes in ${nameOf(path)}`} className={styles.page}>
      {error ? (
        <GitError error={error} />
      ) : (
        isRead &&
        (isUnchanged ? (
          <div className={styles.nothing}>
            <p>This file has no uncommitted changes.</p>
            <div className={styles.choice}>
              <Buttons>
                {hasRolledBack && <Button onPress={() => files.undo(id)}>Undo rollback</Button>}
                <Button onPress={onOpen}>Open the file</Button>
              </Buttons>
            </div>
          </div>
        ) : (
          <>
            {!isGone && <FileProblem id={id} files={files} />}
            <DiffView name={nameOf(path)} before={before ?? ''} now={isGone ? '' : now!} rollback={rollback} />
          </>
        ))
      )}
    </article>
  )
}
