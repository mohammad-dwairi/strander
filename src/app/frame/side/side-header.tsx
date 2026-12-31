import type { FC } from 'react'

import { dropAcross, Tabs } from '@app/tabs'
import { dropRepeatedClick } from '@components/controls'
import { useFrameModel } from '../model'
import { FileActions, OpenItemActions } from './open'
import type { PageSideProps } from './page-side'
import styles from './side-header.module.css'
import { sideNames } from './side-names'
import { usePageSide } from './use-page-side'

/** The tabs of a side of the page, and what can be done with the one on screen. */
export const SideHeader: FC<PageSideProps> = ({ side }) => {
  const { state, onScreen, ways } = useFrameModel()
  const { places, records, tasks } = state
  const { isSplit, otherSide } = onScreen.sides
  const { isUsed, shown } = usePageSide(side)
  const { canMoveAcross, moveAcross, tabsOf } = ways
  const tabId = isUsed ? onScreen.openId : shown.isHome ? undefined : shown.itemId
  return (
    <header className={styles.tabs}>
      <Tabs
        tabs={tabsOf(side)}
        openId={tabId}
        byUse={places.byUse(side)}
        label={isSplit ? `Tabs ${sideNames[side]}` : 'Tabs'}
        isIdle={isSplit && !isUsed}
        isSplit={isSplit}
        onHome={side === 0 ? ways.goHome : undefined}
        onOpen={(id) => ways.openItem(id, records.project?.id, side)}
        onClose={(ids) => ways.closeTabs(ids, side)}
        onReopen={ways.reopenTab && (() => ways.reopenTab?.(side))}
        onOpenWindow={(tabId) => tasks.openWindow({ tabId })}
        onMove={(id, beforeId) => places.moveItem(id, side, beforeId)}
        onPresent={ways.present}
        onOpenBeside={ways.openBeside}
        onMoveAcross={canMoveAcross ? (id) => moveAcross(id, side) : undefined}
        onCloseSplit={() => ways.closeSide(otherSide)}
        dropAt={(id, point, row) => {
          if (!canMoveAcross) {
            return undefined
          }
          const others = tabsOf(side === 0 ? 1 : 0).map(({ id }) => id)
          return dropAcross(row, id, point, side, others, (beforeId) => moveAcross(id, side, beforeId))
        }}
      />
      <span className={styles.actions} onMouseDownCapture={dropRepeatedClick} onClickCapture={dropRepeatedClick}>
        <FileActions side={side} />
        {shown.linked.actions}
        <OpenItemActions side={side} />
      </span>
    </header>
  )
}
