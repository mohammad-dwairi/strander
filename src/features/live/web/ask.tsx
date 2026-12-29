import { type FC, use } from 'react'

import { Button, Buttons, Icon } from '@components/controls'
import { type LiveControls, siteOf } from '@components/links'
import type { CommandError } from '@ipc/types/command-error'
import { errorWords } from '@records/words'
import styles from '../live.module.css'
import { Box, Controls } from '../part'

export interface AskProps {
  readonly address: string
  readonly title: string
  readonly onOpen?: () => void
  readonly onChange: LiveControls['onChange']
  readonly onGet: () => void
  readonly isPending: boolean
  /** Why there is none. */
  readonly error: CommandError | null
}

/** Asks the person before a site is asked for a preview, and says what the site gets to know by that. */
export const Ask: FC<AskProps> = ({ address, title, onOpen, onChange, onGet, isPending, error }) => {
  const { href } = use(Controls)
  const action = error ? 'Try again' : 'Get preview'
  return (
    <Box label={title} onOpen={onOpen}>
      {(options) => (
        <>
          <div className={styles.head}>
            <Icon name="link" />
            <span className={styles.asks}>Get a preview from {siteOf(address)}?</span>
            <span className={styles.fact}>{options}</span>
          </div>
          <p className={styles.words}>
            Strander asks the site once for the title, the summary and the picture of this page. The site sees your
            internet address, as when you open the page.
          </p>
          {error && (
            <p role="alert" className={styles.problem}>
              {errorWords(error)}
            </p>
          )}
          <Buttons>
            <Button onPress={() => onChange(href, 'link')}>Keep the link</Button>
            <Button isPending={isPending} onPress={onGet}>
              {isPending ? 'Getting the preview…' : action}
            </Button>
          </Buttons>
        </>
      )}
    </Box>
  )
}
