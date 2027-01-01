import type { FC, ReactNode } from 'react'

import { IconButton, Switch } from '@components/controls'
import { Panel } from '@components/panel'
import styles from './panel.module.css'

/** The two halves of the panel. */
export type PanelTab = 'comments' | 'versions'

export interface DocumentPanelProps {
  readonly tab: PanelTab
  readonly onTab: (tab: PanelTab) => void
  /** How many comments are open. */
  readonly open: number
  readonly hasNewVersion: boolean
  /** Starts a comment about the whole document. */
  readonly onComment: () => void
  readonly onHide: () => void
  readonly children: ReactNode
}

/** What was said about a document, and what it said before, beside it. */
export const DocumentPanel: FC<DocumentPanelProps> = ({
  tab,
  onTab,
  open,
  hasNewVersion,
  onComment,
  onHide,
  children
}) => (
  <Panel
    label="Comments and versions"
    side="right"
    property="--width-versions"
    actions={<IconButton icon="plus" label="Comment on the whole document" onPress={onComment} />}
    hide={{ label: 'Hide comments and versions', onPress: onHide }}
  >
    <div className={styles.tabs}>
      <Switch
        label="Show"
        choices={[
          { id: 'comments', name: 'Comments', count: open || undefined },
          { id: 'versions', name: 'Versions', hasNews: hasNewVersion }
        ]}
        chosen={tab}
        onChoose={onTab}
      />
    </div>
    {children}
  </Panel>
)
