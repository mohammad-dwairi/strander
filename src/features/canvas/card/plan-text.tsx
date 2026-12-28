import type { FC } from 'react'

import { Markdown } from '@components/markdown'
import { type PlanDraft, sectionWords } from '@records/item'
import styles from './item-content.module.css'

interface PlanTextProps {
  readonly plan: PlanDraft
}

/** The written sections of a plan. In its own tab it has the empty ones too. */
export const PlanText: FC<PlanTextProps> = ({ plan }) => {
  const text = (name: 'goal' | 'approach' | 'openQuestions') =>
    plan[name] && (
      <section>
        <h2 className={styles.heading}>{sectionWords[name]}</h2>
        <Markdown text={plan[name]} level={3} />
      </section>
    )
  const { decisions, steps } = plan
  const isEmpty = !plan.goal && !plan.approach && !plan.openQuestions && decisions.length + steps.length === 0
  if (isEmpty) {
    return <p className={styles.nothing}>Nothing is written in it yet.</p>
  }
  return (
    <div className={styles.plan}>
      {text('goal')}
      {text('approach')}
      {decisions.length > 0 && (
        <section>
          <h2 className={styles.heading}>{sectionWords.decisions}</h2>
          <ul className={styles.list}>
            {decisions.map(({ title, why }, at) => (
              <li key={at}>
                <span className={styles.decision}>{title}</span>
                {why && <p>{why}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {steps.length > 0 && (
        <section>
          <h2 className={styles.heading}>{sectionWords.steps}</h2>
          <ol className={styles.list}>
            {steps.map((step, at) => (
              <li key={at}>{step}</li>
            ))}
          </ol>
        </section>
      )}
      {text('openQuestions')}
    </div>
  )
}
