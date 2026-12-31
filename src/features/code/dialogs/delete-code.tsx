import { type FC, useState } from 'react'

import { Dialog } from '@components/controls'
import { nameOf, useDeleteCode } from '@records/codebase'
import { errorWords } from '@records/words'
import styles from './code-dialogs.module.css'
import type { CodeTargetProps, PlacedTarget } from './code-target'
import { MOST } from './problem-of'

export interface DeleteCodeProps extends Omit<CodeTargetProps, 'place'> {
  readonly targets: readonly PlacedTarget[]
  /** Called with what went to the Trash, also when others did not. */
  readonly onDeleted: (gone: readonly PlacedTarget[]) => void
}

/** Asks before files and folders go to the Trash. */
export const DeleteCode: FC<DeleteCodeProps> = ({ files, targets, onDeleted, onClose }) => {
  const [left, setLeft] = useState(targets)
  const remove = useDeleteCode<PlacedTarget>(files)
  const error = remove.error ?? remove.data?.error
  const [first] = left
  const isOne = left.length === 1
  const hasFolder = left.some(({ isFolder }) => isFolder)
  return (
    <Dialog
      title={isOne ? `Move “${nameOf(first.path)}” to the Trash?` : `Move ${left.length} items to the Trash?`}
      action="Move to Trash"
      kind="danger"
      startsAtAction
      isPending={remove.isPending}
      problem={error ? errorWords(error) : undefined}
      onSubmit={() =>
        remove.mutate(left, {
          onSuccess: ({ gone, error }) => {
            setLeft(left.filter((target) => !gone.includes(target)))
            if (gone.length > 0) {
              onDeleted(gone)
            }
            if (!error) {
              onClose()
            }
          }
        })
      }
      onClose={onClose}
    >
      <ul className={styles.named}>
        {left.slice(0, MOST).map(({ codebase, path, isFolder }) => (
          <li key={`${codebase.id}/${path}`}>{isFolder ? `${path}/` : path}</li>
        ))}
        {left.length > MOST && <li>and {left.length - MOST} more</li>}
      </ul>
      <p>
        {hasFolder && 'A folder goes with everything in it. '}
        You can put {isOne ? 'it' : 'them'} back from the Trash of your Mac.
      </p>
    </Dialog>
  )
}
