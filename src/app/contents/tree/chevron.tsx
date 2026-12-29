import type { FC } from 'react'
import { Button } from 'react-aria-components'

import { Icon } from '@components/controls'
import styles from '../contents.module.css'

interface ChevronProps {
  readonly isOpen: boolean
}

export const Chevron: FC<ChevronProps> = ({ isOpen }) => (
  <Button slot="chevron" className={styles.chevron}>
    <Icon name={isOpen ? 'chevron-down' : 'chevron-right'} />
  </Button>
)
