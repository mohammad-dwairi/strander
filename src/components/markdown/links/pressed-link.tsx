import type { FC, ReactNode } from 'react'

import styles from '../markdown.module.css'

export interface LinkProps {
  /** What the text says of the link, without how it looks. */
  readonly words: string
  readonly children: ReactNode
}

interface PressedLinkProps {
  /** What a press opens. */
  readonly name: string
  /** What is told after the words. */
  readonly note: string
  /** Nothing where the link leads nowhere, so that only its words are there. */
  readonly onOpen?: () => void
  readonly children: ReactNode
}

/** The words of a link, which open what they lead to where that can be, and what is told after them. */
export const PressedLink: FC<PressedLinkProps> = ({ name, note, onOpen, children }) => (
  <>
    {onOpen ? (
      <button
        type="button"
        title={`Open ${name}`}
        className={styles.file}
        // Around it can be a block that is there to be written in.
        onMouseDown={(event) => event.stopPropagation()}
        onClick={onOpen}
      >
        {children}
      </button>
    ) : (
      children
    )}
    <span className={styles.address}>{note}</span>
  </>
)
