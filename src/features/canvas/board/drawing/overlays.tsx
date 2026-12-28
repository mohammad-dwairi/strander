import type { FC } from 'react'

import { PickDialog } from '@components/lists'
import { KindIcon } from '@records/item'
import { DiagramDialog } from '../../diagram-dialog'
import { BoardMenu } from '../../menu'
import { useBoardModel } from '../state/board-model'
import { still } from '../state/live'

/** What stands before the board: its menu, and the dialogs in which a diagram is typed and an item is chosen. */
export const Overlays: FC = () => {
  const { state, doing } = useBoardModel()
  const { items, isDescribing, setDescribing, menu, setMenu, setLive, picking, setPicking } = state
  return (
    <>
      {isDescribing && <DiagramDialog onRead={doing.describe} onClose={() => setDescribing(false)} />}
      {menu && (
        <BoardMenu
          at={menu.at}
          spot={menu.spot}
          on={doing.actions}
          onClose={() => {
            setMenu(undefined)
            setLive(still)
          }}
        />
      )}
      {picking && (
        <PickDialog
          title="Add an item"
          find="Find by name"
          rows={items.map(({ id, kind, title }) => ({ id, name: title, icon: <KindIcon kind={kind} /> }))}
          noMatch={items.length === 0 ? 'There is nothing else here to add yet.' : 'Nothing has that name.'}
          onPick={(itemId) => {
            doing.put({ type: 'item', itemId }, picking)
            setPicking(undefined)
          }}
          onClose={() => setPicking(undefined)}
        />
      )}
    </>
  )
}
