import type { FC } from 'react'

import { DeleteItem, NewItem, type NewItemProps, RenameItem } from '@features/items'
import { useFrameModel } from '../model'

const newKinds: Readonly<Record<string, NewItemProps['kind'] | undefined>> = {
  'new-document': 'document',
  'new-canvas': 'canvas',
  'new-tour': 'tour'
}

/** The dialogs of an item: a new one, and the one that was chosen in a menu. */
export const ItemDialogs: FC = () => {
  const { state, ways } = useFrameModel()
  const { workspace, records, writings, asks } = state
  const { dialog, close } = asks
  const { here, project, itemList } = records
  const chosen = itemList.find(({ id }) => id === asks.chosenId)
  const newKind = newKinds[dialog ?? '']
  if (newKind) {
    return (
      <NewItem
        workspaceId={workspace.id}
        projectId={project?.id ?? null}
        kind={newKind}
        folder={asks.newIn}
        code={asks.tourOf}
        onCreated={({ id }) => {
          if (newKind === 'tour') {
            ways.writeTour(id, asks.tourOf ? 1 : 0)
          } else {
            ways.openHere(id)
          }
          close()
        }}
        onClose={close}
      />
    )
  }
  if (dialog === 'rename-item' && chosen) {
    return <RenameItem place={{ ...here, id: chosen.id }} item={chosen} writings={writings} onClose={close} />
  }
  if (dialog === 'delete-item' && chosen) {
    return (
      <DeleteItem
        {...here}
        item={chosen}
        onDeleted={() => {
          writings.drop(chosen.id)
          ways.closeItems([chosen.id])
          close()
        }}
        onClose={close}
      />
    )
  }
  return null
}
