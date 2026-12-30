import type { CSSProperties, FC } from 'react'

import { useFrameModel } from '../model'
import { BottomHandles } from './bottom-handles'
import { BottomPanel } from './bottom-panel'
import { LeftPanel } from './left-panel'
import { MainPage } from './main-page'
import styles from './panels.module.css'
import { RightPanel } from './right-panel'

/** What is between the strips: the page with the panels at its sides, and the one below all of them. */
export const Middle: FC = () => {
  const { sizes } = useFrameModel().state.panels
  const heights = {
    '--height-terminal': `${sizes.terminal.size}px`,
    '--height-git': `${sizes.git.size}px`
  } as CSSProperties
  const widths = {
    '--width-contents': `${sizes.contents.size}px`,
    '--width-details': `${sizes.details.size}px`,
    '--width-ticket': `${sizes.ticket.size}px`,
    '--width-activity': `${sizes.activity.size}px`,
    '--width-apps': `${sizes.apps.size}px`
  } as CSSProperties
  return (
    <div className={styles.panels} style={heights}>
      <div className={styles.upper} style={widths}>
        <LeftPanel />
        <MainPage />
        <RightPanel />
        <BottomHandles />
      </div>
      <BottomPanel />
    </div>
  )
}
