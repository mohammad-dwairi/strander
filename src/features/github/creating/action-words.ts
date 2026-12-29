import type { PullRequestStart } from '@ipc/types/pull-request-start'

/** What the dialog of a new pull request does next, or nothing where something stands in its way. */
export const actionWords = (start: PullRequestStart | undefined, isDraft?: boolean) => {
  switch (start?.is) {
    case 'notPushed':
      return 'Push'
    case 'open':
      return `Open #${start.number}`
    case 'ready':
      return isDraft ? 'Create draft' : 'Create pull request'
    default:
      return undefined
  }
}
