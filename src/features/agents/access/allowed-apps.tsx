import { type FC, useState } from 'react'
import { Button as RowButton } from 'react-aria-components'

import { Banner, Button, Icon } from '@components/controls'
import type { AllowedApp } from '@ipc/types/allowed-app'
import { useForget } from '@records/agent'
import { errorWords, sentenceMoment } from '@records/words'
import { AppMark } from '../mark'
import styles from './access.module.css'

interface AllowedAppsProps {
  readonly allowed: readonly AllowedApp[]
  readonly now: Date
}

/** The apps that the person let use Strander. They are seldom looked at, so at first there is only how many. */
export const AllowedApps: FC<AllowedAppsProps> = ({ allowed, now }) => {
  const [isOpen, setOpen] = useState(false)
  const forget = useForget()
  return (
    <section className={styles.allowed}>
      <RowButton className={styles.more} aria-expanded={isOpen} onPress={() => setOpen(!isOpen)}>
        <Icon name="agent" />
        <span>Allowed apps</span>
        <span className={styles.count}>{allowed.length}</span>
        <Icon name={isOpen ? 'chevron-down' : 'chevron-right'} />
      </RowButton>
      {forget.error && <Banner>{errorWords(forget.error)}</Banner>}
      {isOpen && (
        <ul aria-label="Allowed apps" className={styles.apps}>
          {allowed.map(({ name, allowedAt }) => (
            <li key={name} className={styles.app}>
              <AppMark app={name} />
              <span className={styles.about}>
                <span className={styles.strong}>{name}</span>
                <span className={styles.muted}>Allowed {sentenceMoment(allowedAt, now)}</span>
              </span>
              <Button
                kind="quiet"
                aria-label={`Remove ${name}`}
                isDisabled={forget.isPending}
                onPress={() => forget.mutate(name)}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
