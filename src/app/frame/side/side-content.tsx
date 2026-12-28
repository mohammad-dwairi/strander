import type { FC, MouseEvent } from 'react'

import { hasOwnMenu } from '@app/pointer'
import { shellStyles } from '@app/shell'
import { useFrameModel } from '../model/frame-model'
import { OpenFile } from './open-file'
import { OpenHome } from './open-home'
import { OpenItem } from './open-item'
import { OpenList } from './open-list'
import type { PageSideProps } from './page-side'
import { SideFailures } from './side-failures'
import { usePageSide } from './use-page-side'

/** What a side of the page shows below its tabs, whatever it is. */
export const SideContent: FC<PageSideProps> = ({ side }) => {
  const { state, onScreen } = useFrameModel()
  const { scroll, asks } = state
  const { itemId, listed, tracker, pull } = usePageSide(side).shown
  /** Opens the menu of the open item beside the pointer, on its page. A part of it with a menu of its own opens that one. */
  const openMenu = (event: MouseEvent) => {
    if (!onScreen.sides.used.place || event.defaultPrevented || hasOwnMenu(event.nativeEvent)) {
      return
    }
    event.preventDefault()
    asks.setMenuAt({ x: event.clientX, y: event.clientY })
  }
  return (
    <div ref={scroll.contentRefs[side]} tabIndex={-1} className={shellStyles.content} onContextMenu={openMenu}>
      <SideFailures side={side} />
      <OpenItem side={side} />
      <OpenFile side={side} />
      {tracker.page}
      {pull.page}
      {onScreen.agents.viewOf(itemId).page}
      {listed && <OpenList what={listed} />}
      <OpenHome side={side} />
    </div>
  )
}
