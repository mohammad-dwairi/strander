import { type FC, useState } from 'react'

import { Banner, type BannerProps } from '@components/controls'
import type { CommandError } from '@ipc/types/command-error'
import { errorWords } from '@records/words'
import styles from '../git.module.css'

/** What Git or a hook said when it refused something. */
const saidIn = ({ details }: CommandError) => {
  const said = (details as { said?: unknown } | undefined)?.said
  return typeof said === 'string' && said !== '' ? said : undefined
}

/** Whether nothing but what Git said tells why. */
const isUnknown = ({ code }: CommandError) => code === 'git.refused' || code === 'github.refused'

interface GitErrorProps extends Pick<BannerProps, 'kind' | 'title' | 'actions' | 'onDismiss'> {
  readonly error: CommandError
  /** Better words than those that the error has everywhere. */
  readonly words?: string
}

/** Why something was not done or could not be read, in words, and in those of Git for who asks for them. */
export const GitError: FC<GitErrorProps> = ({ error, words = errorWords(error), actions = [], ...banner }) => {
  const [isShown, setShown] = useState(isUnknown(error))
  const said = saidIn(error)
  const show = said && {
    name: isShown ? 'Hide what Git said' : 'Show what Git said',
    onPress: () => setShown(!isShown)
  }
  return (
    <div className={styles.problem}>
      <Banner {...banner} actions={show ? [...actions, show] : actions}>
        {words}
      </Banner>
      {said && isShown && (
        <pre tabIndex={0} aria-label="What Git said" className={styles.said}>
          {said}
        </pre>
      )}
    </div>
  )
}
