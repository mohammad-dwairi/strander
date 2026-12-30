import { type FC, useState } from 'react'

import { Dialog } from '@components/controls'
import { UpdateDialog } from '@features/updates'
import type { Terminals } from '@records/terminal'
import { useRestartApp } from '@records/update'
import { errorWords } from '@records/words'
import { commentsIn, countOf, type Lost, runningInAll, type Typed } from './lost'
import { LostWords } from './lost-words'
import { saveAll } from './save-all'

export interface UpdatingProps extends Typed {
  readonly terminals: Terminals
  readonly onClose: () => void
}

/**
 * Whether there is a newer Strander, up to the restart that leads to it. Before that everything in this window is saved, and the
 * person is asked when something would be lost. The other windows saved what was typed when the person left them.
 */
export const Updating: FC<UpdatingProps> = ({ terminals, onClose, ...typed }) => {
  const [lost, setLost] = useState<Lost>()
  const restart = useRestartApp()
  const problem = restart.error ? errorWords(restart.error) : undefined
  const leave = () => {
    typed.writings.leave()
    restart.mutate()
  }
  const look = async () => {
    const unsaved = await saveAll(typed)
    const lost = { unsaved, running: await runningInAll(terminals), comments: commentsIn(typed) }
    if (countOf(lost) > 0) {
      setLost(lost)
    } else {
      leave()
    }
  }
  if (!lost) {
    return (
      <UpdateDialog
        isRestarting={restart.isPending}
        problem={problem}
        onRestart={() => void look()}
        onClose={onClose}
      />
    )
  }
  return (
    <Dialog
      isAlert
      kind="danger"
      title="Restart Strander?"
      about={countOf(lost) > 1 ? 'These end with it. What you saved stays.' : undefined}
      action="Restart"
      leave="Not now"
      isPending={restart.isPending}
      problem={problem}
      onSubmit={leave}
      onClose={onClose}
    >
      <LostWords lost={lost} end="Strander" />
    </Dialog>
  )
}
