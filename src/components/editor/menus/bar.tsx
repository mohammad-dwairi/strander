import type { EditorView } from 'prosemirror-view'
import { type FC, type MouseEvent, useLayoutEffect, useRef } from 'react'
import { Toolbar } from 'react-aria-components'

import { scrollerOf } from '@components/scroller'
import styles from '../editor.module.css'
import { scaleOf } from '../view'

interface BarProps {
  readonly view: EditorView
  readonly from: number
  readonly label: string
  readonly children: React.ReactNode
}

/** The words stay selected when a tool is pressed: WebKit gives the focus to what is around a button, not to the button. */
const keepFocus = (event: MouseEvent) => {
  if (!(event.target instanceof HTMLInputElement)) {
    event.preventDefault()
  }
}

export const Bar: FC<BarProps> = ({ view, from, label, children }) => {
  const bar = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = bar.current!
    const page = element.offsetParent?.getBoundingClientRect()
    if (!page) {
      return
    }
    const { left, top, bottom } = view.coordsAtPos(from)
    const scale = scaleOf(element.offsetParent)
    const height = element.offsetHeight * scale
    const width = element.offsetWidth * scale
    const topOfSight = scrollerOf(element)?.getBoundingClientRect().top ?? 0
    const isBelow = top - height - 8 < topOfSight
    const at = isBelow ? bottom + 8 : top - height - 8
    const most = page.width - width
    element.style.left = `${Math.max(0, Math.min(left - page.left, most)) / scale}px`
    element.style.top = `${(at - page.top) / scale}px`
  }, [view, from])
  return (
    // Before the buttons, which tell nobody else of a press.
    <div onMouseDownCapture={keepFocus}>
      <Toolbar ref={bar} aria-label={label} className={styles.bar}>
        {children}
      </Toolbar>
    </div>
  )
}
