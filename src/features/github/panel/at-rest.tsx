import type { FC } from 'react'

import type { PullRequest } from '@ipc/types/pull-request'
import { restWords, SaidOf } from '@records/pull-request'
import { Labels } from '../labels'
import styles from './rows.module.css'

interface AtRestProps {
  readonly one: PullRequest
}

/** All that is known of a pull request in the list, with the whole of its title. */
export const AtRest: FC<AtRestProps> = ({ one }) => {
  const said = restWords(one)
  return (
    <>
      <strong className={styles.whole}>{one.title}</strong>
      <span className={styles.branches}>
        #{one.number} by {one.author}, {one.from} into {one.into}
      </span>
      <Labels labels={one.labels} />
      {said.length > 0 && (
        <span className={styles.said}>
          {said.map((one) => (
            <SaidOf key={one.words} said={one} />
          ))}
        </span>
      )}
    </>
  )
}
