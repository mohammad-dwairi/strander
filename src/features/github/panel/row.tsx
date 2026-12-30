import { type FC, useEffect, useRef, useState } from 'react'
import { ListBoxItem, Tooltip, TooltipTrigger } from 'react-aria-components'

import type { PullRequest } from '@ipc/types/pull-request'
import { rowWords, SignOf } from '@records/pull-request'
import { agoWords } from '@records/words'
import { AtRest } from './at-rest'
import styles from './rows.module.css'

interface RowProps {
  readonly one: PullRequest
  readonly now: Date
}

/** How long the pointer rests before all of it is there, in milliseconds. */
const REST = 500

export const Row: FC<RowProps> = ({ one, now }) => {
  const place = useRef<HTMLDivElement>(null)
  const rest = useRef<number>(undefined)
  const [isOpen, setOpen] = useState(false)
  const close = () => {
    clearTimeout(rest.current)
    setOpen(false)
  }
  useEffect(() => () => clearTimeout(rest.current), [])
  const said = rowWords(one)
  return (
    <ListBoxItem
      ref={place}
      id={one.number}
      textValue={`${one.title} #${one.number}, ${said.words}`}
      className={styles.row}
      onHoverStart={() => {
        rest.current = window.setTimeout(() => setOpen(true), REST)
      }}
      onHoverEnd={close}
      onPressStart={close}
    >
      <SignOf said={said} />
      <span className={styles.name}>{one.title}</span>
      <span className={styles.about}>
        <span className={styles.by}>
          #{one.number} {one.author}
        </span>
        <span>{agoWords(one.updatedAt, now)}</span>
      </span>
      <TooltipTrigger isOpen={isOpen} onOpenChange={setOpen}>
        <Tooltip triggerRef={place} placement="end top" className={styles.rest}>
          <AtRest one={one} />
        </Tooltip>
      </TooltipTrigger>
    </ListBoxItem>
  )
}
