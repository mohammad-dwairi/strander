import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Face } from '@components/face'
import type { Version } from '@ipc/types/version'
import { aboutOf, authorOf, versionName } from '@records/version'
import { nearMoment } from '@records/words'
import styles from './versions-panel.module.css'

export interface VersionRowProps {
  readonly version: Version
  readonly now: Date
  readonly isOpen: boolean
  readonly onOpen: () => void
}

/** A version in the list: who wrote it, what it is and when. */
export const VersionRow: FC<VersionRowProps> = ({ version, now, isOpen, onOpen }) => {
  const about = aboutOf(version)
  return (
    <Button aria-current={isOpen || undefined} className={styles.row} onPress={onOpen}>
      <Face name={version.app ?? undefined} tone={version.app ? 'app' : 'own'} />
      <span className={styles.words}>
        <span className={styles.title}>
          {versionName(version.number)}
          {version.isNew && <span role="img" aria-label="New" className={styles.news} />}
        </span>
        {about && <span>{about}</span>}
        <span className={styles.about}>{`${authorOf(version)}, ${nearMoment(version.at, now)}`}</span>
      </span>
    </Button>
  )
}
