import type { FC } from 'react'

import { Banner } from '@components/controls'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import { useStartAfterPush } from '@records/pull-request'

export interface AfterPushProps {
  readonly codebase: CodebaseOfProject
  readonly branch: string | null
  /** How many commits were pushed, in words. */
  readonly title: string
  /** When it was pushed, so that GitHub is asked once for each time. */
  readonly pushedAt: number
  readonly onCreate: () => void
  readonly onOpen: (number: number) => void
  readonly onDismiss: () => void
}

/** What was pushed, with what usually comes next: a pull request, or the one that is there. */
export const AfterPush: FC<AfterPushProps> = ({ codebase, branch, title, pushedAt, onCreate, onOpen, onDismiss }) => {
  const { data } = useStartAfterPush(codebase, branch, pushedAt)
  const next =
    data?.is === 'ready'
      ? { words: `${branch} has no pull request yet.`, name: 'Create pull request', onPress: onCreate }
      : data?.is === 'open'
        ? {
            words: `${branch} is open as #${data.number}.`,
            name: `Open #${data.number}`,
            onPress: () => onOpen(data.number)
          }
        : undefined
  return (
    <Banner kind="done" title={title} actions={next && [next]} onDismiss={onDismiss}>
      {next?.words}
    </Banner>
  )
}
