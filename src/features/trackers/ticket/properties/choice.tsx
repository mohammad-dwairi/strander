import type { FC, ReactNode } from 'react'
import { Button } from 'react-aria-components'

import { Menu } from '@components/controls'
import { Row } from './row'
import styles from './ticket-properties.module.css'

interface ChoiceProps {
  readonly name: string
  readonly value: ReactNode
  readonly children: ReactNode
}

/** One choice among a few, with what it is now on the button that opens the others. */
export const Choice: FC<ChoiceProps> = ({ name, value, children }) => (
  <Row name={name}>
    <Menu
      label={name}
      trigger={
        <Button aria-label={name} className={styles.value}>
          {value}
        </Button>
      }
    >
      {children}
    </Menu>
  </Row>
)
