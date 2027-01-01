import type { ReactNode } from 'react'
import { ToggleButton, ToggleButtonGroup } from 'react-aria-components'

import styles from './switch.module.css'

export interface SwitchProps<Id extends string> {
  /** Names what is chosen, for assistive technology. */
  readonly label: string
  readonly choices: readonly {
    readonly id: Id
    readonly name: string
    readonly count?: number
    /** Whether there is something new in it. */
    readonly hasNews?: boolean
  }[]
  readonly chosen: Id
  readonly onChoose: (id: Id) => void
}

/** A few ways to see the same, one of which is always chosen. */
export const Switch = <Id extends string>({ label, choices, chosen, onChoose }: SwitchProps<Id>): ReactNode => (
  <ToggleButtonGroup
    aria-label={label}
    selectionMode="single"
    disallowEmptySelection
    selectedKeys={[chosen]}
    onSelectionChange={([id]) => onChoose(id as Id)}
    className={styles.switch}
  >
    {choices.map(({ id, name, count, hasNews }) => (
      <ToggleButton key={id} id={id} className={styles.choice}>
        {name}
        {count !== undefined && <span className={styles.count}>{count}</span>}
        {hasNews && <span role="img" aria-label="new" className={styles.news} />}
      </ToggleButton>
    ))}
  </ToggleButtonGroup>
)
