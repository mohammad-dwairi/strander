import type { FC } from 'react'

import { Icon } from '@components/controls'
import styles from './face.module.css'
import { initialsOf } from './initials'

export interface FaceProps {
  /** Nothing for the person at this Mac, whom Strander knows no name of. */
  readonly name?: string
  /** Whose it is: that of the person at this Mac, of an app, or of anybody else. */
  readonly tone: 'own' | 'app' | 'other'
  readonly isSmall?: boolean
}

const others = ['amber', 'indigo', 'purple', 'cyan', 'yellow'] as const

/** The same person has the same colour everywhere. */
const colourOf = (name: string) =>
  others[[...name.toLowerCase()].reduce((sum, letter) => sum + letter.codePointAt(0)!, 0) % others.length]

/** A circle that stands for who wrote something. It stands beside the name, so assistive technology is not told of it. */
export const Face: FC<FaceProps> = ({ name, tone, isSmall }) => (
  <span
    aria-hidden
    data-tone={tone === 'own' ? 'own' : tone === 'app' ? 'indigo' : colourOf(name ?? '')}
    data-small={isSmall || undefined}
    className={styles.face}
  >
    {name ? initialsOf(name) : <Icon name="person" />}
  </span>
)
