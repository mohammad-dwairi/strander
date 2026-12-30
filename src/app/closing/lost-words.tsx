import type { FC } from 'react'

import { Icon } from '@components/controls'
import styles from './closing-window.module.css'
import type { Lost } from './lost'
import { LostGroup } from './lost-group'

interface LostWordsProps {
  readonly lost: Lost
  /** What it all ends with. */
  readonly end?: string
}

/** From this many of a kind on, they are in a list. */
const LIST = 3

/** Says what ends with the window: in one sentence when it is one thing, and by its kind under a sentence of the dialog otherwise. */
export const LostWords: FC<LostWordsProps> = ({ lost: { running, unsaved, comments }, end = 'this window' }) => {
  const kinds = [running, unsaved, comments]
  if (kinds.flat().length === 1) {
    const [{ name, place }] = kinds.flat()
    if (running.length > 0) {
      return (
        <p>
          <strong>{name}</strong> still runs in the terminal{place && ` “${place}”`}, and ends with {end}.
        </p>
      )
    }
    return unsaved.length > 0 ? (
      <p>What you typed last in “{name}” is not saved, and will be lost.</p>
    ) : (
      <p>You typed a comment and did not send it. It will be lost.</p>
    )
  }
  const lists = kinds.filter(({ length }) => length >= LIST).length
  const common = { isList: lists > 0, isShort: lists > 1, listFrom: LIST }
  return (
    <div className={styles.lost}>
      <LostGroup
        {...common}
        icon={<Icon name="terminal" />}
        title={running.length === 1 ? 'A program still runs' : 'Programs still run'}
        things={running}
      />
      <LostGroup {...common} icon={<Icon name="failed" />} title="Not saved, and lost" isDanger things={unsaved} />
      <LostGroup
        {...common}
        icon={<Icon name="comment" />}
        title={comments.length === 1 ? 'A comment that you did not send' : 'Comments that you did not send'}
        things={comments}
      />
    </div>
  )
}
