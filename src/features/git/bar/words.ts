import type { GitState } from '@ipc/types/git-state'
import type { GitTask } from '@records/git'
import { count } from '@records/words'

/** What Git does right now. */
export const taskWords = (task: GitTask, { ahead, behind }: GitState) => {
  switch (task.do) {
    case 'commit':
      return 'Committing'
    case 'rollback':
      return 'Rolling back'
    case 'switch':
      return `Checking out ${task.name}`
    case 'create':
      return 'Creating the branch'
    case 'fetch':
      return 'Fetching'
    case 'pull':
      return behind > 0 ? `Pulling ${count(behind, 'commit')}` : 'Pulling'
    case 'push':
      return ahead > 0 ? `Pushing ${count(ahead, 'commit')}` : 'Pushing'
    case 'pull-push':
      return 'Pulling, then pushing'
  }
}
