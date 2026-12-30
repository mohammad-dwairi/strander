import type { GitState } from '@ipc/types/git-state'
import type { GitTask } from '@records/git'

export const commits = (count: number) => (count === 1 ? '1 commit' : `${count} commits`)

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
      return behind > 0 ? `Pulling ${commits(behind)}` : 'Pulling'
    case 'push':
      return ahead > 0 ? `Pushing ${commits(ahead)}` : 'Pushing'
    case 'pull-push':
      return 'Pulling, then pushing'
  }
}
