import type { EditorView } from 'prosemirror-view'
import { type FC, useLayoutEffect, useRef } from 'react'
import { Toolbar } from 'react-aria-components'

import styles from '../editor.module.css'
import { scaleOf } from '../view'

interface BarProps {
  readonly view: EditorView
  readonly from: number
  readonly label: string
  readonly children: React.ReactNode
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
    const isBelow = top - height - 8 < topOfSight(element)
    const at = isBelow ? bottom + 8 : top - height - 8
    const most = page.width - width
    element.style.left = `${Math.max(0, Math.min(left - page.left, most)) / scale}px`
    element.style.top = `${(at - page.top) / scale}px`
  }, [view, from])
  return (
    <Toolbar ref={bar} aria-label={label} className={styles.bar}>
      {children}
    </Toolbar>
  )
}

/** Where the part of the page starts that scrolls around an element. */
const topOfSight = (element: Element) => {
  for (let around = element.parentElement; around; around = around.parentElement) {
    if (getComputedStyle(around).overflowY === 'auto') {
      return around.getBoundingClientRect().top
    }
  }
  return 0
}
