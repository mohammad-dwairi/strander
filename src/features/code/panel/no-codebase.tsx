import type { FC } from 'react'

import { Button, Buttons } from '@components/controls'
import styles from './code-panel.module.css'

interface NoCodebaseProps {
  readonly onLink: () => void
}

/** What the panel says while no codebase is linked. */
export const NoCodebase: FC<NoCodebaseProps> = ({ onLink }) => (
  <div className={styles.nothing}>
    <p>Link the folder of your code to read and change it beside your plans and documents.</p>
    <Buttons>
      <Button kind="primary" onPress={onLink}>
        Link a codebase…
      </Button>
    </Buttons>
  </div>
)
