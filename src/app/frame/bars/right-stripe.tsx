import type { FC } from 'react'

import { StripeSwitch } from '@app/shell'
import { useFrameModel } from '../model'
import styles from './stripe.module.css'

/** The strip at the right: the details, the questions, the versions, Activity, the AI apps and what they are told, which take turns. */
export const RightStripe: FC = () => {
  const { state, onScreen } = useFrameModel()
  const { panels, records } = state
  const { sides, areDetailsShown, areInstructionsShown, questions, versions, agents } = onScreen
  return (
    <div className={styles.stripe} data-side="right">
      {sides.detailed && (
        <StripeSwitch
          name="Details"
          icon="link"
          isOn={areDetailsShown}
          onPress={() => panels.showDetails(!areDetailsShown)}
        />
      )}
      {questions.button}
      {versions.button}
      {agents.buttons}
      {records.project && (
        <StripeSwitch
          name="Instructions for AI"
          icon="instructions"
          isOn={areInstructionsShown}
          onPress={() => panels.showInstructions(!areInstructionsShown)}
        />
      )}
    </div>
  )
}
