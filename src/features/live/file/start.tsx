import type { FC } from 'react'

import { CodePreview } from '@components/code'
import type { LinesAt } from '@components/links'
import type { OneProject } from '@ipc/types/one-project'
import { type FileRoot, nameOf, useCodeText } from '@records/codebase'
import { errorWords } from '@records/words'
import styles from '../live.module.css'
import { LiveLines } from './live-lines'
import { MoreLines } from './more-lines'

/** How many lines of a file are shown. All of them are in its tab. */
const LINES = 14

interface StartProps {
  readonly roots: readonly FileRoot[]
  readonly project: OneProject
  readonly path: string
  readonly at?: LinesAt
}

export const Start: FC<StartProps> = ({ roots: [{ id, isCodebase }, ...others], project, path, at }) => {
  const codebase = { ...project, id }
  const { data, error } = useCodeText(codebase, path, { isWatched: true })
  if (error && others.length > 0) {
    return <Start key={others[0].id} roots={others} project={project} path={path} at={at} />
  }
  // What is no text there, such as a PDF, is shown by its own app, to which its tab has the way.
  if (!isCodebase && error?.code === 'code.no-text') {
    return null
  }
  if (error) {
    return <p className={styles.rest}>{errorWords(error)}</p>
  }
  if (!data) {
    return <div aria-busy className={styles.waiting} />
  }
  if (at) {
    return <LiveLines codebase={codebase} path={path} text={data.text} at={at} />
  }
  const lines = data.text.split('\n')
  const more = lines.length - LINES
  return (
    <>
      <div className={styles.code}>
        <CodePreview name={nameOf(path)} text={lines.slice(0, LINES).join('\n')} />
      </div>
      {more > 0 && <MoreLines count={more} />}
    </>
  )
}
