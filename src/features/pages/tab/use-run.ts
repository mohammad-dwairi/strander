import { useId, useState, useSyncExternalStore } from 'react'

import { createListeners } from '@components/listeners'
import type { CommandError } from '@ipc/types/command-error'
import type { Run } from './run-bar'

/** The tab whose page runs. There is one at most, and the same page can be on both sides. */
let runner: string | undefined

const { subscribe, tell } = createListeners()

const letRun = (id: string) => {
  runner = id
  tell()
}

/** Whether the code of a page runs, and why it does not any more. Only the person starts it. */
export const useRun = (html?: string) => {
  // What the person saw when they pressed "Run". Whoever changes it, such as an AI app, starts nothing by that.
  const [started, setStarted] = useState<string>()
  /** Why it does not run any more, when the person did not stop it. */
  const [ended, setEnded] = useState<'changed' | CommandError>()
  const id = useId()
  const isTurn = useSyncExternalStore(subscribe, () => runner === id)
  const isRunning = started !== undefined && started === html && isTurn
  // Also when it is changed back.
  if (started !== undefined && !isRunning) {
    setStarted(undefined)
    setEnded(isTurn ? 'changed' : undefined)
  }
  const run: Run = isRunning ? 'running' : (ended ?? 'still')
  return {
    run,
    onRun: () => {
      letRun(id)
      setEnded(undefined)
      setStarted(html)
    },
    onStop: () => setStarted(undefined),
    onFail: (error: CommandError) => {
      setStarted(undefined)
      setEnded(error)
    }
  }
}
