import type { FC } from 'react'

import type { LineRange } from '@components/code'
import { Button } from '@components/controls'
import { nameOfFile } from '@components/links'
import type { TourCode } from '@ipc/types/tour-code'
import { FileIcon } from '@records/codebase'
import styles from '../code-card.module.css'
import type { WrittenCode } from './use-written-code'

interface CardHeadProps {
  readonly file: string
  /** The lines that count, as they are counted by now, or nothing for the whole file. */
  readonly now?: LineRange
  /** Whether the file is there, so that lines can be named. */
  readonly isThere: boolean
  readonly own: TourCode | null
  readonly written: WrittenCode
}

const linesWords = (now?: LineRange) => {
  if (!now) {
    return 'The whole file'
  }
  return now.from === now.to ? `Line ${now.from}` : `Lines ${now.from} to ${now.to}`
}

/** What is shown of a file while a step is written, or what the person is to choose in it. */
export const CardHead: FC<CardHeadProps> = ({ file, now, isThere, own, written }) => {
  const { aimedFor, isOwn, release, chooseFor, cancel } = written
  if (aimedFor !== undefined) {
    return (
      <header role="status" className={`${styles.head} ${styles.asking}`}>
        <span className={styles.asked}>{`Drag over the lines that “${aimedFor}” is about`}</span>
        <Button onPress={() => chooseFor('words')}>Another file</Button>
        <Button onPress={cancel}>Cancel</Button>
      </header>
    )
  }
  const name = nameOfFile(file)
  return (
    <header className={styles.head}>
      <FileIcon name={name} />
      <h3 className={styles.name}>{name}</h3>
      <span className={styles.way}>{file.slice(0, -name.length - 1)}</span>
      {isThere && isOwn && <span className={styles.lines}>{linesWords(now)}</span>}
      {isOwn || !own ? (
        <Button onPress={() => chooseFor('step')}>Another file</Button>
      ) : (
        <Button onPress={release}>{`Back to ${nameOfFile(own.file)}`}</Button>
      )}
    </header>
  )
}
