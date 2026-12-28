import type { FC } from 'react'

import { FolderDialogs } from '@app/contents'
import { itemsOf } from '@records/folder'
import { useFrameModel } from '../model/frame-model'

/** The dialog of what is to be done to a folder, and that in which an item is moved. */
export const FolderTask: FC = () => {
  const { state, ways } = useFrameModel()
  const { records, rows, tasks, writings, asks } = state
  const { here, folderList, itemList } = records
  const { task, setTask } = asks
  if (!task) {
    return null
  }
  return (
    <FolderDialogs
      task={task}
      place={here}
      folders={folderList}
      onCreated={({ id, parentId }) => rows.reveal(parentId ? [parentId, id] : [id])}
      onMove={tasks.moving.move}
      onLeave={(what) => writings.settle(itemsOf(folderList, itemList, what))}
      onMoved={(what) => {
        const ids = itemsOf(folderList, itemList, what)
        ids.forEach(writings.drop)
        ways.closeItems(ids)
      }}
      onClose={() => setTask(undefined)}
    />
  )
}
