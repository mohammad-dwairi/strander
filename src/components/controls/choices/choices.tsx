import type { ReactNode } from 'react'
import { Label, Radio, RadioGroup, Text } from 'react-aria-components'

import styles from './choices.module.css'

export interface ChoicesProps<Id extends string> {
  readonly label: string
  readonly value: Id
  readonly onChange: (id: Id) => void
  readonly choices: readonly { readonly id: Id; readonly name: string; readonly icon?: ReactNode }[]
  /** What the chosen one means. */
  readonly help?: string
}

/** A choice of a few that are all in sight beside each other. */
export const Choices = <Id extends string>({ label, value, onChange, choices, help }: ChoicesProps<Id>) => (
  <RadioGroup value={value} onChange={(id) => onChange(id as Id)} orientation="horizontal" className={styles.group}>
    <Label className={styles.label}>{label}</Label>
    <div className={styles.choices}>
      {choices.map(({ id, name, icon }) => (
        <Radio key={id} value={id} className={styles.choice}>
          {icon && (
            <span aria-hidden className={styles.icon}>
              {icon}
            </span>
          )}
          {name}
        </Radio>
      ))}
    </div>
    {help && (
      <Text slot="description" className={styles.help}>
        {help}
      </Text>
    )}
  </RadioGroup>
)
