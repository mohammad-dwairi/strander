import type { FC } from 'react'

import type { Colour } from '@ipc/types/colour'
import { initialsOf } from '@components/face'
import styles from './mark.module.css'

export interface MarkProps {
  readonly name: string
  /** The colour of a project. The mark of a workspace has none of them. */
  readonly colour?: Colour
  readonly size: 'small' | 'medium' | 'large'
}

/** The initials of a workspace or a project, always beside its name. */
export const Mark: FC<MarkProps> = ({ name, colour, size }) => (
  <span aria-hidden data-colour={colour ?? 'workspace'} className={`${styles.mark} ${styles[size]}`}>
    {initialsOf(name)}
  </span>
)
