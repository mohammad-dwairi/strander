import type { FC } from 'react'

import { DeleteItem, NewItem, RenameItem } from '@features/items'
import { projectKinds } from '@records/item'
import { useFrameModel } from '../model/frame-model'

/** The dialogs of an item: a new one, and the one that was chosen in a menu. */
export const ItemDialogs: FC = () => {
  const { state, ways } = useFrameModel()
  const { workspace, records, writings, asks } = state
  const { dialog, close } = asks
  const { here, project, itemList } = records
  const chosen = itemList.find(({ id }) => id === asks.chosenId)
  const newKind = projectKinds.find((kind) => dialog === `new-${kind}`)
  if (newKind) {
    return (
      <NewItem
        workspaceId={workspace.id}
        projectId={project?.id ?? null}
        kind={newKind}
        folder={asks.newIn}
        onCreated={(created) => {
          ways.openHere(created.id)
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
          ways.closeItem(chosen.id)
          close()
        }}
        onClose={close}
      />
    )
  }
  return null
}
