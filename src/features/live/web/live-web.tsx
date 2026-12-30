import { type FC, use } from 'react'

import { Icon } from '@components/controls'
import { LiveContext, ownWords } from '@components/links'
import styles from '../live.module.css'
import { Controls, Part } from '../part'

export interface LiveWebProps {
  readonly address: string
}

/** A page of the web in a document, as a card with the words of the link and where it leads, the site first. The site is never asked for anything. */
export const LiveWeb: FC<LiveWebProps> = ({ address }) => {
  const { words } = use(Controls)
  const openWeb = use(LiveContext)?.openWeb
  return (
    <Part
      icon={<Icon name="link" />}
      title={ownWords(words, address) ?? address.replace(/^https?:\/\//, '')}
      onOpen={openWeb && (() => openWeb(address))}
    >
      {/* Nobody can follow a link in a copy, so it says all of the address there. */}
      <p className={styles.address}>
        {openWeb ? address.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') : address}
      </p>
    </Part>
  )
}
