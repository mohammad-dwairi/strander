import type { FC } from 'react'

import { initialsOf } from '@components/face'
import type { Colour } from '@ipc/types/colour'
import styles from './mark.module.css'

export interface MarkProps {
  readonly name: string
  /** The letters that the person chose instead of those from the name. */
  readonly initials?: string | null
  /** The colour of a project. The mark of a workspace has none of them. */
  readonly colour?: Colour
  /** How wide and high it is, in pixels. */
  readonly size: 16 | 20 | 24 | 28 | 32 | 40
}

/** The initials of a workspace or a project, always beside its name. */
export const Mark: FC<MarkProps> = ({ name, initials, colour, size }) => (
  <span aria-hidden data-colour={colour ?? 'workspace'} data-size={size} className={styles.mark}>
    {initials ?? initialsOf(name)}
  </span>
)
