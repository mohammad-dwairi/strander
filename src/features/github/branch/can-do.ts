import type { PullRequestStart } from '@ipc/types/pull-request-start'
import { commitWords } from '@records/pull-request'

interface CanDo {
  readonly words: string
  readonly action?: string
}

const onlyHere = (commits: number) => {
  if (commits === 0) {
    return 'It is not on GitHub yet'
  }
  return `${commitWords(commits)} ${commits === 1 ? 'is' : 'are'} only on this Mac`
}

/** What a branch can do, and the words of the button for it. There is no button where nothing can be proposed. */
export const canDo = (start: PullRequestStart | undefined): CanDo => {
  switch (start?.is) {
    case undefined:
      return { words: 'Asking GitHub…' }
    case 'ready':
      return {
        words: `${commitWords(start.commitCount)} that ${start.into} doesn’t have`,
        action: 'Create pull request'
      }
    case 'notPushed':
      return { words: onlyHere(start.commits), action: 'Push, then create' }
    case 'open':
      return { words: `Open as #${start.number}. What you push is added to it.`, action: `Open #${start.number}` }
    case 'intoItself':
      return { words: 'Create a branch to propose a change.' }
    case 'nothingNew':
      return { words: `It has no commit that ${start.into} doesn’t have.` }
    case 'elsewhere':
      return { words: 'It goes to a remote that is not on GitHub.' }
    case 'noBranch':
      return { words: 'Check out a branch to propose a change.' }
  }
}
