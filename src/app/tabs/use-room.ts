import { type RefObject, useEffect, useEffectEvent, useLayoutEffect, useState } from 'react'

import { withoutRoom } from './room'

/** How wide the button for the tabs without room is, with two digits. */
const MORE = 56

/** Measures the tabs of a row at their narrowest, all of them in it, and gives the ids of those without room. */
const measured = (row: HTMLElement, byUse: readonly string[], openId?: string) => {
  row.dataset.measuring = ''
  const { columnGap, paddingLeft, paddingRight } = getComputedStyle(row)
  const gap = parseFloat(columnGap) || 0
  const home = row.querySelector<HTMLElement>('[data-home]')
  const tabs = [...row.querySelectorAll<HTMLElement>('[data-tab]')]
  const inside = row.clientWidth - (parseFloat(paddingLeft) || 0) - (parseFloat(paddingRight) || 0)
  const room = {
    width: inside - (home ? home.getBoundingClientRect().width + gap : 0),
    gap,
    more: MORE,
    widths: new Map(tabs.map((tab) => [tab.dataset.tab!, tab.getBoundingClientRect().width]))
  }
  delete row.dataset.measuring
  // Nothing is laid out while the window is hidden.
  return row.clientWidth > 0 ? withoutRoom(room, byUse, openId) : []
}

/** The ids of the tabs that find no room in their row. */
export const useRoom = (row: RefObject<HTMLElement | null>, byUse: readonly string[], openId?: string) => {
  const [hidden, setHidden] = useState<readonly string[]>([])
  const measure = useEffectEvent(() => {
    const next = measured(row.current!, byUse, openId)
    setHidden((before) => (before.join('\n') === next.join('\n') ? before : next))
  })
  // At each change of the row, before it is drawn: a name, an icon and the tab on screen change how wide it is.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- only what is laid out says what has room
  useLayoutEffect(() => measure())
  useEffect(() => {
    const again = () => measure()
    const sizes = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(again)
    sizes?.observe(row.current!)
    // jsdom has no fonts.
    const fonts = document.fonts as FontFaceSet | undefined
    fonts?.addEventListener('loadingdone', again)
    return () => {
      sizes?.disconnect()
      fonts?.removeEventListener('loadingdone', again)
    }
  }, [row])
  return hidden
}
