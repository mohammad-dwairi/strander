import { type FC, useState } from 'react'

import type { Typed } from '@app/typed'
import type { Shown } from '@ipc/types/shown'
import type { Terminals } from '@records/terminal'
import { useEndWindow, useWatchWindow } from '@records/window'
import { countOf, type Lost, lostOf, runningIn } from './lost'
import { LostDialog } from './lost-dialog'

export interface ClosingWindowProps extends Typed {
  readonly terminals: Terminals
  /** Shows what the person pressed a notification about. */
  readonly onShow: (shown: Shown) => void
}

/**
 * What happens when the person closes this window while there are others: everything is saved, and the window ends. They are
 * asked first when something would be lost by it.
 */
export const ClosingWindow: FC<ClosingWindowProps> = ({ terminals, onShow, ...typed }) => {
  const [lost, setLost] = useState<Lost>()
  const end = useEndWindow()
  const leave = () => {
    // A scratch without a word goes with the window, as everywhere that a person leaves one.
    typed.writings.leave()
    end.mutate()
  }
  const close = async () => {
    const lost = await lostOf(typed, () => runningIn(terminals))
    if (countOf(lost) > 0) {
      setLost(lost)
    } else {
      leave()
    }
  }
  useWatchWindow(() => void close(), onShow)
  if (!lost && !end.error) {
    return null
  }
  return (
    <LostDialog
      lost={lost}
      title="Close this window?"
      action="Close window"
      isPending={end.isPending}
      error={end.error}
      onSubmit={leave}
      onClose={() => {
        setLost(undefined)
        end.reset()
      }}
    />
  )
}
