import type { FC } from 'react'

import { SHARES } from '@app/panels'
import { shellStyles } from '@app/shell'
import { FilePath } from '@features/code'
import { codebaseName } from '@records/codebase'
import { useFrameModel } from '../model'
import { SideContent } from './side-content'
import { SideHeader } from './side-header'
import { sideNames } from './side-names'
import { usePageSide } from './use-page-side'

export interface PageSideProps {
  readonly side: 0 | 1
}

/** One side of the page: its tabs, and what is open in it. */
export const PageSide: FC<PageSideProps> = ({ side }) => {
  const { state, onScreen, ways } = useFrameModel()
  const { isOwnHome, isSplit } = onScreen.sides
  const { itemId, file, linked, item, place } = usePageSide(side).shown
  const goHere = () => ways.goToSide(side)
  return (
    <div
      role={isSplit ? 'region' : undefined}
      aria-label={isSplit ? sideNames[side] : undefined}
      data-side-of-page={side}
      className={shellStyles.panel}
      style={{ flexGrow: isSplit ? `var(${SHARES[side]})` : 1 }}
      onPointerDownCapture={goHere}
      onKeyDownCapture={goHere}
      onFocusCapture={() => {
        if (state.isTabbing()) {
          goHere()
        }
      }}
    >
      {!isOwnHome && <SideHeader side={side} />}
      {file && itemId && <FilePath codebase={codebaseName(state.code.codebaseOf(itemId)!)} path={file.path} />}
      {linked.path && (
        <FilePath codebase={linked.path.of} path={linked.path.path}>
          {linked.facts}
        </FilePath>
      )}
      {item?.kind === 'document' && place && onScreen.versions.lineOf(place, item.hasNewVersion)}
      <SideContent side={side} />
    </div>
  )
}
