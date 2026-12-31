import type { CommandError } from '@ipc/types/command-error'
import { nameOf } from '@records/codebase'
import type { useMoveEntries } from '@records/linked-folder'
import { errorWords } from '@records/words'

type Task = Pick<ReturnType<typeof useMoveEntries>, 'data' | 'error'>

const wordsOf = (error: CommandError, name: string, done: string) =>
  error.code === 'code.exists'
    ? `There is a “${name}” in that folder already, so this one was not ${done}.`
    : `“${name}” was not ${done}. ${errorWords(error)}`

/** Why files did not all move or were not all copied, or nothing. */
export const notDoneWords = ({ data, error }: Task, done: 'moved' | 'copied') => {
  if (error) {
    return errorWords(error)
  }
  const failed = data?.failed
  // It is there, and only the first one did not go.
  if (failed?.error.code === 'code.copied-alone') {
    return errorWords(failed.error)
  }
  return failed && wordsOf(failed.error, nameOf(failed.entry.path), done)
}
