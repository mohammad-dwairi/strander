import { type FC, useState } from 'react'

import { Dialog } from '@components/controls'
import type { Shown } from '@ipc/types/shown'
import type { Terminals } from '@records/terminal'
import { useEndWindow, useWatchWindow } from '@records/window'
import { errorWords } from '@records/words'
import { commentsIn, type Lost, runningIn, type Typed, unsavedIn } from './lost'
import { LostWords } from './lost-words'

/** How long a save can take until the person is asked whether to wait for it, in milliseconds. */
const LONGEST_SAVE = 3000

export interface ClosingWindowProps extends Typed {
  readonly terminals: Terminals
  /** Shows what the person pressed a notification about. */
  readonly onShow: (shown: Shown) => void
}

/** Saves what is typed, and gives the names of what is not saved after that. */
const saveAll = async (typed: Typed) => {
  const all = [typed.writings, typed.codeFiles, typed.ticketWritings]
  all.forEach((one) => one.saveAll())
  const isSaving = () => all.some((one) => [...one.all().values()].some((each) => each.isSaving))
  await new Promise<void>((resolve) => {
    const ends = [() => clearTimeout(late)]
    const end = () => {
      ends.forEach((stop) => stop())
      resolve()
    }
    const late = setTimeout(end, LONGEST_SAVE)
    // In a moment of its own, because what is typed meanwhile is saved right after the save before it.
    const look = () => queueMicrotask(() => !isSaving() && end())
    ends.push(...all.map((one) => one.subscribe(look)))
    look()
  })
  return unsavedIn(typed)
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
    const running = await runningIn(terminals)
    const comments = commentsIn(typed)
    if (running.length + unsaved.length + comments.length > 0) {
      setLost({ running, unsaved, comments })
    } else {
      leave()
    }
  }
  useWatchWindow(() => void close(), onShow)
  if (!lost && !end.error) {
    return null
  }
  const isSeveral = lost && lost.running.length + lost.unsaved.length + lost.comments.length > 1
  return (
    <Dialog
      isAlert
      kind="danger"
      title="Close this window?"
      about={isSeveral ? 'These end with it. What you saved stays.' : undefined}
      action="Close window"
      isPending={end.isPending}
      problem={end.error ? errorWords(end.error) : undefined}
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
