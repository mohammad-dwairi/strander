import type { FC } from 'react'

import { WritingField } from '@components/controls'
import { Editor } from '@components/editor'
import type { Tour } from '@ipc/types/tour'
import styles from '../slides.module.css'
import { type Change, MOST_STEPS, withMoved, without } from './edits'
import { StepOrder } from './step-order'

export interface WrittenOpeningProps {
  readonly title: string
  readonly tour: Tour
  readonly onRename: (title: string) => void
  readonly onChange: (change: Change<Tour>) => void
  readonly onAdd: () => void
  readonly onGo: (step: number) => void
}

/** The opening of a tour while it is written: what all of it is about, beside its steps in their order. */
export const WrittenOpening: FC<WrittenOpeningProps> = ({ title, tour, onRename, onChange, onAdd, onGo }) => (
  <div className={styles.opening}>
    <div data-column="" tabIndex={-1} className={styles.text}>
      <div className={styles.words}>
        <h1 className={styles.name}>
          <WritingField label="Name of the tour" value={title} maxLength={120} isLine onChange={onRename} />
        </h1>
        <div className={styles.written}>
          <Editor
            label="The full picture"
            text={tour.text}
            level={2}
            maxLength={10_000}
            placeholder="What is this tour about? Start with the full picture, or type / for a drawing of it."
            onChange={(text) => onChange((tour) => ({ ...tour, text }))}
          />
        </div>
      </div>
    </div>
    <div className={styles.beside}>
      <StepOrder
        steps={tour.steps}
        canAdd={tour.steps.length < MOST_STEPS}
        onGo={onGo}
        onAdd={onAdd}
        onDelete={(step) => onChange(without(step))}
        onMove={(step, before) => onChange(withMoved(step, before))}
      />
    </div>
  </div>
)
