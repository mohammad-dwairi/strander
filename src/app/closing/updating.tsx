import { type FC, useState } from 'react'

import type { Typed } from '@app/typed'
import { UpdateDialog } from '@features/updates'
import type { Terminals } from '@records/terminal'
import { useRestartApp } from '@records/update'
import { errorWords } from '@records/words'
import { countOf, type Lost, lostOf, runningInAll } from './lost'
import { LostDialog } from './lost-dialog'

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
  const leave = () => {
    typed.writings.leave()
    restart.mutate()
  }
  const look = async () => {
    const lost = await lostOf(typed, () => runningInAll(terminals))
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
        problem={errorWords(restart.error)}
        onRestart={() => void look()}
        onClose={onClose}
      />
    )
  }
  return (
    <LostDialog
      lost={lost}
      end="Strander"
      title="Restart Strander?"
      action="Restart"
      leave="Not now"
      isPending={restart.isPending}
      error={restart.error}
      onSubmit={leave}
      onClose={onClose}
    />
  )
}
