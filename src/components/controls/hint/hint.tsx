import { type FC, type ReactNode, useEffect, useRef, useState } from 'react'
import { Tooltip, TooltipTrigger } from 'react-aria-components'

import styles from './hint.module.css'

export interface HintProps {
  /** All of the text. */
  readonly text: string
  /** Whether it says more than is there, so that it is shown even while nothing is cut. */
  readonly saysMore?: boolean
  readonly className?: string
  readonly children: ReactNode
}

/** How long the pointer rests before the text is there, in milliseconds. */
const REST = 500

const isCut = ({ scrollWidth, clientWidth, scrollHeight, clientHeight }: HTMLElement) =>
  scrollWidth > clientWidth || scrollHeight > clientHeight

/** A text that may be cut, and all of it while the pointer rests on it. It can stand in a button. */
export const Hint: FC<HintProps> = ({ text, saysMore = false, className, children }) => {
  const place = useRef<HTMLSpanElement>(null)
  const rest = useRef<number>(undefined)
  const [isOpen, setOpen] = useState(false)
  const close = () => {
    clearTimeout(rest.current)
    setOpen(false)
  }
  useEffect(() => () => clearTimeout(rest.current), [])
  return (
    <>
      <span
        ref={place}
        className={className}
        onPointerEnter={({ currentTarget }) => {
          clearTimeout(rest.current)
          if (saysMore || isCut(currentTarget)) {
            rest.current = window.setTimeout(() => setOpen(true), REST)
          }
        }}
        onPointerLeave={close}
        onPointerDown={close}
      >
        {children}
      </span>
      <TooltipTrigger isOpen={isOpen} onOpenChange={setOpen}>
        <Tooltip triggerRef={place} placement="bottom" className={styles.whole}>
          {text}
        </Tooltip>
      </TooltipTrigger>
    </>
  )
}
