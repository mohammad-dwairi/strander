import { type CSSProperties, type FC, useRef } from 'react'

import { useSlideIn } from '@components/motion'
import { useFrameModel } from '../model'
import { BottomHandles } from './bottom-handles'
import { BottomPanel } from './bottom-panel'
import { LeftPanel } from './left-panel'
import { MainPage } from './main-page'
import styles from './panels.module.css'
import { RightPanel } from './right-panel'

/** What is between the strips: the page with the panels at its sides, and the one below all of them. */
export const Middle: FC = () => {
  const { state, onScreen } = useFrameModel()
  const { sizes, left, isTerminalShown, isGitShown } = state.panels
  const { sides, areDetailsShown, questions, versions, agents } = onScreen
  const upper = useRef<HTMLDivElement>(null)
  const main = () => upper.current?.querySelector(':scope > main')
  useSlideIn({ side: 'left', find: () => main()?.previousElementSibling, isThere: left !== undefined })
  useSlideIn({
    side: 'right',
    find: () => upper.current?.querySelector(':scope > main ~ :not([role="separator"])'),
    isThere: Boolean(
      sides.beside || areDetailsShown || questions.panel || versions.panel || agents.panel || agents.apps
    ),
    beside: onScreen.openId
  })
  useSlideIn({
    side: 'bottom',
    find: () => upper.current?.nextElementSibling,
    isThere: isTerminalShown || (isGitShown && state.code.place !== undefined)
  })
  const heights = {
    '--height-terminal': `${sizes.terminal.size}px`,
    '--height-git': `${sizes.git.size}px`
  } as CSSProperties
  const widths = {
    '--width-contents': `${sizes.contents.size}px`,
    '--width-details': `${sizes.details.size}px`,
    '--width-ticket': `${sizes.ticket.size}px`,
    '--width-activity': `${sizes.activity.size}px`,
    '--width-questions': `${sizes.questions.size}px`,
    '--width-versions': `${sizes.versions.size}px`,
    '--width-instructions': `${sizes.instructions.size}px`,
    '--width-apps': `${sizes.apps.size}px`
  } as CSSProperties
  return (
    <div className={styles.panels} style={heights}>
      <div ref={upper} className={styles.upper} style={widths}>
        <LeftPanel />
        <MainPage />
        <RightPanel />
        <BottomHandles />
      </div>
      <BottomPanel />
    </div>
  )
}
