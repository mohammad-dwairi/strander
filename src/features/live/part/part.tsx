import type { FC, ReactNode } from 'react'
import { Button } from 'react-aria-components'

import styles from '../live.module.css'
import { Box } from './box'
import { useIsCompact } from './use-is-compact'

export interface PartProps {
  readonly icon: ReactNode
  /** The name of the colour that its strand has in the cable. What is not of Strander has none. */
  readonly knot?: string
  /** The name of a ticket, before its title. */
  readonly name?: string
  readonly title: string
  readonly fact?: ReactNode
  /** What can be chosen of what it shows, as a section of its menu. */
  readonly choices?: ReactNode
  /** Whether nothing is shown but what it is, when the address of the link does not say that. */
  readonly isCompact?: boolean
  /** Nothing where nobody can press it. */
  readonly onOpen?: () => void
  readonly children?: ReactNode
}

/**
 * One live part, in a box, so that nobody takes what it shows for the text around it: what it is, with its name that opens
 * it, and what it shows. A press anywhere else opens its menu where the text is written.
 */
export const Part: FC<PartProps> = ({ icon, knot, name, title, fact, choices, isCompact, onOpen, children }) => {
  const isCard = useIsCompact()
  return (
    <Box label={title} knot={knot} onOpen={onOpen} choices={choices}>
      {(options) => (
        <>
          <div className={styles.head}>
            {icon}
            {onOpen ? (
              <Button className={styles.name} onPress={onOpen}>
                {name && <span className={styles.key}>{name}</span>}
                {title}
              </Button>
            ) : (
              <span className={styles.asks}>{title}</span>
            )}
            <span className={styles.fact}>{fact}</span>
            {options}
          </div>
          {!(isCompact ?? isCard) && children}
        </>
      )}
    </Box>
  )
}
