import { type FC, useState } from 'react'

import { Button } from '@components/controls'
import type { Check } from '@ipc/types/check'
import { checksWords, checkWords, SaidOf } from '@records/pull-request'
import styles from '../github.module.css'

interface ChecksProps {
  readonly checks: readonly Check[]
}

/** What the checks come to. The ones that ask for something are in sight, and the others once the person wants them. */
export const Checks: FC<ChecksProps> = ({ checks }) => {
  const [isOpen, setOpen] = useState(false)
  const all = checksWords(checks)
  if (!all) {
    return null
  }
  const shown = isOpen ? checks : checks.filter(({ state }) => state === 'failed' || state === 'running')
  return (
    <li>
      <div className={styles.checks}>
        <SaidOf said={all} />
        {(isOpen || shown.length < checks.length) && (
          <Button kind="quiet" onPress={() => setOpen(!isOpen)}>
            {isOpen ? 'Show fewer' : 'Show all checks'}
          </Button>
        )}
      </div>
      {shown.length > 0 && (
        <ul aria-label="Checks" className={styles.checkList}>
          {shown.map(({ name, state }, at) => (
            <li key={`${name} ${at}`}>
              <SaidOf said={{ ...checkWords[state], words: name }} />
              <span className={styles.quiet}>{checkWords[state].words}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
