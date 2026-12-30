import type { FC } from 'react'
import { ToggleButton } from 'react-aria-components'

import { Hint } from '@components/controls'
import styles from './find-bar.module.css'

interface FindChoiceProps {
  /** Its short sign, such as "Aa". */
  readonly sign: string
  readonly label: string
  readonly isChosen: boolean
  readonly onChange: (isChosen: boolean) => void
}

/** One way to look for the words, which is on or off. */
export const FindChoice: FC<FindChoiceProps> = ({ sign, label, isChosen, onChange }) => (
  <ToggleButton aria-label={label} isSelected={isChosen} onChange={onChange} className={styles.choice}>
    <Hint text={label} saysMore>
      {sign}
    </Hint>
  </ToggleButton>
)
