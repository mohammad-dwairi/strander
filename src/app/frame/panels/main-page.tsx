import type { CSSProperties, FC } from 'react'

import { SHARES, SplitHandle } from '@app/panels'
import { ResizeHandle } from '@components/controls'
import { useFrameModel } from '../model'
import { PageSide } from '../side'
import styles from './panels.module.css'

/** The page, with one side or two, and what the panels beside it are made wider with. */
export const MainPage: FC = () => {
  const { state, onScreen } = useFrameModel()
  const { left, sizes, share } = state.panels
  const { sides, areDetailsShown, areInstructionsShown, questions, versions, agents } = onScreen
  const shares = { [SHARES[0]]: share.size, [SHARES[1]]: 1 - share.size } as CSSProperties
  return (
    <main className={styles.main} style={shares}>
      {left && <ResizeHandle label={`Resize ${left}`} side="left" property="--width-contents" {...sizes.contents} />}
      {sides.beside && (
        <ResizeHandle label="Resize the open item" side="right" property="--width-ticket" {...sizes.ticket} />
      )}
      {areDetailsShown && (
        <ResizeHandle label="Resize details" side="right" property="--width-details" {...sizes.details} />
      )}
      {questions.panel && (
        <ResizeHandle label="Resize questions" side="right" property="--width-questions" {...sizes.questions} />
      )}
      {versions.panel && (
        <ResizeHandle label="Resize versions" side="right" property="--width-versions" {...sizes.versions} />
      )}
      {agents.panel && (
        <ResizeHandle label="Resize activity" side="right" property="--width-activity" {...sizes.activity} />
      )}
      {areInstructionsShown && (
        <ResizeHandle
          label="Resize instructions for AI"
          side="right"
          property="--width-instructions"
          {...sizes.instructions}
        />
      )}
      {agents.apps && <ResizeHandle label="Resize AI apps" side="right" property="--width-apps" {...sizes.apps} />}
      <PageSide side={0} />
      {sides.isSplit && <SplitHandle {...share} />}
      {sides.isSplit && <PageSide side={1} />}
    </main>
  )
}
