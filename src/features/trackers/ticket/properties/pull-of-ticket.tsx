import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Hint, IconButton } from '@components/controls'
import { detailsStyles as details } from '@features/items'
import type { LinkedPullRequest } from '@ipc/types/linked-pull-request'
import type { LinkedPulls } from '@records/pull-request'
import { PullMark } from '../../ticket-card'
import styles from './ticket-properties.module.css'

interface PullOfTicketProps {
  readonly link: LinkedPullRequest
  readonly pulls: LinkedPulls
  readonly onUnlink: () => void
}

export const PullOfTicket: FC<PullOfTicketProps> = ({ link, pulls, onUnlink }) => {
  const said = pulls.said(link)
  const title = pulls.title(link)
  const open = pulls.opens(link)
  const words = [title, `#${link.number}`, said?.words].filter(Boolean).join(', ')
  const about = (
    <>
      <PullMark said={said} />
      <Hint text={[title, said?.words].filter(Boolean).join('. ')} saysMore={!!said} className={details.name}>
        {title ?? `#${link.number}`}
      </Hint>
      {title && <span className={styles.number}>#{link.number}</span>}
    </>
  )
  return (
    <li className={details.link}>
      {open ? (
        <Button aria-label={words} className={details.row} onPress={open}>
          {about}
        </Button>
      ) : (
        <span className={details.row}>{about}</span>
      )}
      <span className={details.unlink}>
        <IconButton icon="close" label="Remove the link" of={`#${link.number}`} onPress={onUnlink} />
      </span>
    </li>
  )
}
