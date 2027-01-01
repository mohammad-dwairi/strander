import type { FC } from 'react'

import { Icon, MenuItem, Submenu } from '@components/controls'
import type { LinkedFilePlace } from '@ipc/types/linked-file-place'
import { useAppsOfLinkedFile } from '@records/linked-folder'
import { AppItems } from './app-items'

interface OpenItemsProps extends LinkedFilePlace {
  /** Opens it in the app with that identifier. */
  readonly onOpen: (app: string) => void
  /** Whether a button for its own app stands beside the menu already. */
  readonly isBeside?: boolean
}

/** What opens a file in another app, first in its own. */
export const OpenItems: FC<OpenItemsProps> = ({ folder, path, onOpen, isBeside }) => {
  const { app, apps = [] } = useAppsOfLinkedFile({ folder, path }).data ?? {}
  return (
    <>
      {app && !isBeside && (
        <MenuItem icon={<Icon name="open" />} name={`Open in ${app.name}`} onAction={() => onOpen(app.id)} />
      )}
      {apps.length > 0 && (
        <Submenu icon={<Icon name="open" />} name="Open with">
          <AppItems apps={apps} onOpen={onOpen} />
        </Submenu>
      )}
    </>
  )
}
