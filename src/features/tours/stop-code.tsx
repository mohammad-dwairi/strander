import { type FC, useMemo } from 'react'

import { GuidedCode, type StepSign } from '@components/code'
import { nameOfFile } from '@components/links'
import { Nothing } from '@components/nothing'
import { errorWords } from '@records/words'
import { noteOf } from './note-of'
import { placeOfLine, shownFile } from './shown-file'
import type { StopPaneProps } from './stop-pane'
import styles from './stop-pane.module.css'

interface StopCodeProps extends Pick<StopPaneProps, 'stop' | 'found' | 'steps' | 'stops' | 'onGo'> {
  /** The step that is shown, and nothing where the person looks around. */
  readonly at?: number
}

/** The code of a file with the lines that count, and a sign at each line where another step begins. */
export const StopCode: FC<StopCodeProps> = ({ stop, found, at, steps, stops, onGo }) => {
  const file = useMemo(() => (found.state === 'there' ? shownFile(found) : undefined), [found])
  const signs = useMemo(
    () =>
      !file
        ? []
        : steps.flatMap((step, index): StepSign[] => {
            const other = stops[index]
            const from = other?.state === 'there' ? other.found?.now?.from : undefined
            if (index + 1 === at || step.file !== stop.file || from === undefined) {
              return []
            }
            const line = placeOfLine(file, from)
            return line > 0 ? [{ line, step: index + 1, title: step.title }] : []
          }),
    [at, file, steps, stop.file, stops]
  )
  if (found.state === 'reading') {
    return <div aria-busy className={styles.code} />
  }
  if (!file) {
    const words = found.state === 'failed' ? errorWords(found.error) : noteOf(stop, found)
    return <div className={styles.nothing}>{words && <Nothing isPage title={words} />}</div>
  }
  const { lines } = stop
  return (
    <div className={styles.code}>
      <GuidedCode
        name={nameOfFile(stop.file)}
        {...file}
        signs={signs}
        stop={[at, stop.file, lines?.from, lines?.to].join(' ')}
        onStep={onGo}
      />
    </div>
  )
}
