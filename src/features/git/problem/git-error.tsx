import type { FC } from 'react'

import { Banner } from '@components/controls'
import type { CommandError } from '@ipc/types/command-error'
import { errorWords } from '@records/words'
import styles from '../git.module.css'

/** What Git or a hook said when it refused something, if nothing else tells why. */
const saidIn = ({ details }: CommandError) => {
  const said = (details as { said?: unknown } | undefined)?.said
  return typeof said === 'string' && said !== '' ? said : undefined
}

interface GitErrorProps {
  readonly error: CommandError
  readonly actions?: readonly { name: string; onPress: () => void }[]
}

/** Why something could not be read, in words, and in those of Git when there are no better ones. */
export const GitError: FC<GitErrorProps> = ({ error, actions }) => {
  const said = saidIn(error)
  return (
    <div className={styles.problem}>
      <Banner actions={actions}>{errorWords(error)}</Banner>
      {said && (
        <pre tabIndex={0} aria-label="What Git said" className={styles.said}>
          {said}
        </pre>
      )}
    </div>
  )
}
