import type { FC } from 'react'

import { Icon } from '@components/controls'
import type { LinkedPullRequest } from '@ipc/types/linked-pull-request'
import { type LinkedPulls, SaidOf } from '@records/pull-request'
import styles from './ticket-card.module.css'

interface PullOfCardProps {
  readonly link: LinkedPullRequest
  readonly pulls: LinkedPulls
}

/** A pull request that the ticket is linked to, and how far it is. */
export const PullOfCard: FC<PullOfCardProps> = ({ link, pulls }) => {
  const said = pulls.said(link)
  const open = pulls.opens(link)
  const about = (
    <>
      <Icon name="pull-request" />
      <span>#{link.number}</span>
      {said && <SaidOf said={said} />}
    </>
  )
  return open ? (
    <button type="button" className={styles.pull} onClick={open}>
      {about}
    </button>
  ) : (
    <span className={styles.pull}>{about}</span>
  )
}
