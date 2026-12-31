import { type FC, type ReactNode, type SyntheticEvent, useEffect, useEffectEvent } from 'react'

import type { Lead, PointedLink } from '@components/links'
import styles from '../markdown.module.css'

interface LeadingLinkProps extends Omit<PointedLink, 'words'> {
  readonly lead: Lead
  readonly children: ReactNode
}

const isSame = (one: Omit<PointedLink, 'words'>, { file, lines }: PointedLink) =>
  one.file === file && one.lines?.from === lines?.from && one.lines?.to === lines?.to

/** Words about some lines of the code beside them, which light these up while they are pointed at or once they are pressed. */
export const LeadingLink: FC<LeadingLinkProps> = ({ file, lines, lead, children }) => {
  const { pointed, point, hold } = lead
  const linkOf = ({ currentTarget }: SyntheticEvent) => ({ file, lines, words: currentTarget })
  const leave = () => point(undefined)
  const leaveLast = useEffectEvent(leave)
  useEffect(() => () => leaveLast(), [])
  return (
    // A button of HTML never breaks over two lines, and these are words of a sentence.
    <span
      role="button"
      tabIndex={0}
      data-lit={(pointed && isSame({ file, lines }, pointed)) || undefined}
      className={styles.leading}
      onPointerEnter={(event) => point(linkOf(event))}
      onPointerLeave={leave}
      onFocus={(event) => point(linkOf(event))}
      onBlur={leave}
      onClick={(event) => hold(linkOf(event))}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          hold(linkOf(event))
        }
      }}
    >
      {children}
    </span>
  )
}
