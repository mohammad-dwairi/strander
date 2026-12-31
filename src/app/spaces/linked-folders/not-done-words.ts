import type { CommandError } from '@ipc/types/command-error'
import { nameOf } from '@records/codebase'
import type { Went } from '@records/linked-folder'
import { errorWords } from '@records/words'

const wordsOf = (error: CommandError, name: string, done: string) =>
  error.code === 'code.exists'
    ? `There is a “${name}” in that folder already, so this one was not ${done}.`
    : `“${name}” was not ${done}. ${errorWords(error)}`

/** Why files did not all move or were not all copied, or nothing. */
export const notDoneWords = ({ failed }: Went, done: 'moved' | 'copied') => {
  // It is there, and only the first one did not go.
  if (failed?.error.code === 'code.copied-alone') {
    return errorWords(failed.error)
  }
  return failed && wordsOf(failed.error, nameOf(failed.entry.path), done)
}
