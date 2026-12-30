import type { FC, ReactNode } from 'react'

import { IconButton } from '@components/controls'
import styles from './panel.module.css'

interface PanelFrameProps {
  readonly title: string
  /** Goes one step back, on the way to connect an app. */
  readonly onBack?: () => void
  /** What the header offers beside hiding the panel. */
  readonly action?: ReactNode
  readonly footer?: ReactNode
  readonly children: ReactNode
  readonly onHide: () => void
}

export const PanelFrame: FC<PanelFrameProps> = ({ title, onBack, action, footer, children, onHide }) => (
  <section aria-label="AI apps" className={styles.panel}>
    <header className={styles.header}>
      {onBack && <IconButton icon="left" label="Back" onPress={onBack} />}
      <h2 className={styles.title}>{title}</h2>
      {action}
      <IconButton icon="minus" label="Hide AI apps" onPress={onHide} />
    </header>
    <div className={styles.content}>{children}</div>
    {footer}
  </section>
)
