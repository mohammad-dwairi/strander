import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { LargeIcon } from '@components/controls'
import type { Workspace } from '@ipc/types/workspace'
import styles from './tray.module.css'

export interface LeadProps {
  readonly workspace: Workspace
  /** Whether the page of the workspace itself is on screen, and nothing that is in it. */
  readonly isOnPage: boolean
  /** Goes to the page of the workspace. */
  readonly onPage: () => void
}

/** The workspace at the start of the tray, whose projects follow. On its own page it is a title, and leads nowhere. */
export const Lead: FC<LeadProps> = ({ workspace: { name, isPersonal }, isOnPage, onPage }) => {
  const words = (
    <>
      {isPersonal && <LargeIcon name="home" />}
      <span className={styles.title}>{name}</span>
    </>
  )
  const look = { 'data-kept': true, 'data-home': isPersonal || undefined, className: styles.lead }
  return isOnPage ? (
    <span aria-current="page" {...look}>
      {words}
    </span>
  ) : (
    <Button aria-label={isPersonal ? name : `${name}, go to its page`} onPress={onPage} {...look}>
      {words}
    </Button>
  )
}
