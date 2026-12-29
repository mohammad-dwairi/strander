import type { FC } from 'react'
import { ToggleButton, ToggleButtonGroup } from 'react-aria-components'

import { type PartSize, partSizes } from '@records/workspace'
import styles from './board.module.css'

interface SizeChoiceProps {
  /** The name of the part. */
  readonly name: string
  readonly size: PartSize
  readonly onChoose: (size: PartSize) => void
}

/** The three sizes of a part, by their first letters. */
export const SizeChoice: FC<SizeChoiceProps> = ({ name, size, onChoose }) => (
  <ToggleButtonGroup
    aria-label={`Size of ${name}`}
    selectionMode="single"
    disallowEmptySelection
    selectedKeys={[size]}
    onSelectionChange={(keys) => onChoose(partSizes.find((size) => keys.has(size))!)}
    className={styles.sizes}
  >
    {partSizes.map((size) => (
      <ToggleButton key={size} id={size} aria-label={size[0].toUpperCase() + size.slice(1)}>
        {size[0].toUpperCase()}
      </ToggleButton>
    ))}
  </ToggleButtonGroup>
)
