import type { FC } from 'react'

import { ItemActions } from '@features/items'
import type { ItemSummary } from '@ipc/types/item-summary'
import { itemToMove } from '@records/folder'
import { useFrameModel } from '../../model'
import type { PageSideProps } from '../page-side'
import { usePageSide } from '../use-page-side'
import { PageTheme } from './page-theme'

/** What can be done with the item that a side of the page shows. */
export const OpenItemActions: FC<PageSideProps> = ({ side }) => {
  const { state, ways } = useFrameModel()
  const { asks, pageFiles, tasks, writings } = state
  const { isUsed, shown } = usePageSide(side)
  const { item, place } = shown
  if (!place || !item) {
    return null
  }
  const { id, kind } = item
  /** Makes a copy for others, of what there is one of. */
  const copiesOut: Partial<Record<ItemSummary['kind'], () => void>> = {
    document: () => asks.setCopiedId(id),
    page: () => tasks.savePage.mutate({ ...place, title: item.title })
  }
  return (
    <ItemActions
      key={id}
      id={id}
      writings={writings}
      onMove={kind !== 'scratch' ? () => asks.setTask({ do: 'move', what: itemToMove(item) }) : undefined}
      onDelete={() => ways.doWithItem('delete', item)}
      pins={tasks.pinning.menuOf(id)}
      onPresent={kind === 'document' || kind === 'tour' ? () => ways.present(id) : undefined}
      onCopyOut={copiesOut[kind]}
      file={
        kind === 'page'
          ? { isShown: pageFiles.isShown(side, id), onToggle: () => pageFiles.switchFile(side, id) }
          : undefined
      }
      menuAt={isUsed ? asks.menuAt : undefined}
      beside={
        kind === 'page' && !pageFiles.isShown(side, id) ? (
          <PageTheme isTurned={pageFiles.isTurned(id)} onTurn={() => pageFiles.turn(id)} />
        ) : undefined
      }
      onMenuClose={() => asks.setMenuAt(undefined)}
    />
  )
}
