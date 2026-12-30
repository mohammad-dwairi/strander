import type { FC } from 'react'

import type { Colour } from '@ipc/types/colour'
import styles from './strand.module.css'

export interface StrandProps {
  readonly colour: Colour
}

/** A strand in the colour of a project, always beside its name. */
export const Strand: FC<StrandProps> = ({ colour }) => (
  <span aria-hidden data-colour={colour} className={styles.strand} />
)
