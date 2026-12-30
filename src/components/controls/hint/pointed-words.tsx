import { type FC, type ReactNode, type SyntheticEvent, useRef, useState } from 'react'
import { Tooltip, TooltipTrigger } from 'react-aria-components'

import styles from './hint.module.css'

export interface PointedWordsProps {
  readonly className?: string
  /** A drawing, whose parts have in `data-says` what each stands for. */
  readonly children: ReactNode
}

/** A drawing that says what a part of it stands for, while the pointer or the focus is on that. */
export const PointedWords: FC<PointedWordsProps> = ({ className, children }) => {
  const part = useRef<HTMLElement>(null)
  const [words, setWords] = useState<string>()
  const look = ({ target }: SyntheticEvent) => {
    const inside = target as Element
    part.current =
      inside.closest<HTMLElement>('[data-says]') ?? inside.querySelector<HTMLElement>(':scope > [data-says]')
    setWords(part.current?.dataset.says)
  }
  const close = () => setWords(undefined)
  return (
    <div className={className} onPointerOver={look} onPointerLeave={close} onFocus={look} onBlur={close}>
      {children}
      {words && (
        <TooltipTrigger isOpen onOpenChange={close}>
          <Tooltip key={words} triggerRef={part} placement="top" className={styles.whole}>
            {words}
          </Tooltip>
        </TooltipTrigger>
      )}
    </div>
  )
}
