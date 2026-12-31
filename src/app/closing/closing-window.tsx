import { type FC, useState } from 'react'

import type { Typed } from '@app/typed'
import { Dialog } from '@components/controls'
import type { Shown } from '@ipc/types/shown'
import type { Terminals } from '@records/terminal'
import { useEndWindow, useWatchWindow } from '@records/window'
import { errorWords } from '@records/words'
import { commentsIn, countOf, type Lost, runningIn } from './lost'
import { LostWords } from './lost-words'
import { saveAll } from './save-all'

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
    const unsaved = await saveAll(typed)
    const lost = { unsaved, running: await runningIn(terminals), comments: commentsIn(typed) }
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
  const isSeveral = lost && countOf(lost) > 1
  return (
    <Dialog
      isAlert
      kind="danger"
      title="Close this window?"
      about={isSeveral ? 'These end with it. What you saved stays.' : undefined}
      action="Close window"
      isPending={end.isPending}
      problem={errorWords(end.error)}
      onSubmit={leave}
      onClose={() => {
        setLost(undefined)
        end.reset()
      }}
    >
      {lost && <LostWords lost={lost} />}
    </Dialog>
  )
}
