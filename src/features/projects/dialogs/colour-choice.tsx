import type { FC } from 'react'
import { Label, Radio, RadioGroup, Text } from 'react-aria-components'

import { Icon } from '@components/controls'
import type { Colour } from '@ipc/types/colour'
import { Strand } from '@records/project'
import styles from './colour-choice.module.css'
import { colours } from './colours'

export interface ColourChoiceProps {
  readonly value: Colour
  readonly onChange: (colour: Colour) => void
  /** What the chosen one means here. */
  readonly help: string
}

/** The colours that a project can have, each filled with its own. */
export const ColourChoice: FC<ColourChoiceProps> = ({ value, onChange, help }) => (
  <RadioGroup
    value={value}
    onChange={(colour) => onChange(colour as Colour)}
    orientation="horizontal"
    className={styles.colour}
  >
    <Label className={styles.label}>
      Color
      <span aria-hidden>{colours.find(({ id }) => id === value)!.name}</span>
    </Label>
    <div className={styles.colours}>
      {colours.map(({ id, name }) => (
        <Radio key={id} value={id} aria-label={name} data-accent={id} className={styles.choice}>
          <Strand colour={id} />
          <Icon name="check" />
        </Radio>
      ))}
    </div>
    <Text slot="description" className={styles.help}>
      {help}
    </Text>
  </RadioGroup>
)
