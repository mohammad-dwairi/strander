import type { FC } from 'react'

import { Hint } from '@components/controls'
import type { LinkedPullRequest } from '@ipc/types/linked-pull-request'
import type { LinkedPulls } from '@records/pull-request'
import { PullMark } from './pull-mark'
import styles from './ticket-card.module.css'

/** What stands for the pull requests of a ticket on its card: the number of the first, and how many more there are. */
export const pullOnCard = ([first, ...others]: readonly LinkedPullRequest[]) =>
  `#${first.number}${others.length > 0 ? ` +${others.length}` : ''}`

interface PullOfCardProps {
  readonly links: readonly LinkedPullRequest[]
  readonly pulls: LinkedPulls
}

/** The first pull request that the ticket is linked to, and how far it is. What there is of the others is told with it. */
export const PullOfCard: FC<PullOfCardProps> = ({ links, pulls }) => {
  const [first] = links
  const said = pulls.said(first)
  const open = pulls.opens(first)
  const words = links
    .map((link) => ['Pull request', `#${link.number}`, pulls.said(link)?.words.toLowerCase()].filter(Boolean).join(' '))
    .join(', ')
  const about = (
    <Hint text={words} saysMore className={styles.pullWords}>
      <PullMark said={said} />
      {pullOnCard(links)}
    </Hint>
  )
  return open ? (
    <button type="button" aria-label={words} className={styles.pull} onClick={open}>
      {about}
    </button>
  ) : (
    <span role="img" aria-label={words} className={styles.pull}>
      {about}
    </span>
  )
}
