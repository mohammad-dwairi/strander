import type { FC } from 'react'
import { ToggleButton } from 'react-aria-components'

import type { ProjectQuestion } from '@ipc/types/project-question'
import { labelsToPress, type QuestionsView } from '@records/question'
import styles from './label-filter.module.css'

export interface LabelFilterProps {
  readonly questions: readonly ProjectQuestion[]
  readonly view: QuestionsView
  readonly onLabels: (labels: readonly string[]) => void
}

/** The labels to press. What is shown then has all of them, so one that would leave nothing is not there. */
export const LabelFilter: FC<LabelFilterProps> = ({ questions, view, onLabels }) => {
  const labels = labelsToPress(questions, view)
  if (labels.length === 0) {
    return null
  }
  return (
    <div role="group" aria-label="Filter by label" className={styles.filter}>
      <ToggleButton className={styles.choice} isSelected={view.labels.length === 0} onChange={() => onLabels([])}>
        All
      </ToggleButton>
      {labels.map((label) => (
        <ToggleButton
          key={label}
          className={styles.choice}
          isSelected={view.labels.includes(label)}
          onChange={(isOn) =>
            onLabels(isOn ? [...view.labels, label] : view.labels.filter((pressed) => pressed !== label))
          }
        >
          {label}
        </ToggleButton>
      ))}
    </div>
  )
}
