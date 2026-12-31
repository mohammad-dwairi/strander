import type { FC, ReactNode } from 'react'

import { Panel } from '@components/panel'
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
  <Panel
    label="AI apps"
    title={title}
    side="right"
    property="--width-apps"
    onBack={onBack}
    actions={action}
    hide={{ label: 'Hide AI apps', onPress: onHide }}
  >
    <div className={styles.content}>{children}</div>
    {footer}
  </Panel>
)
