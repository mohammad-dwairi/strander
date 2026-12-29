import { type MouseEvent, useState } from 'react'

import { Banner, ContextMenu, MenuItem } from '@components/controls'
import type { Pin } from '@ipc/types/pin'
import type { PinPage } from '@ipc/types/pin-page'
import { useSetPin } from '@records/pin'
import { errorWords } from '@records/words'
import { useWorkspaceName } from '@records/workspace'
import { PinItems } from './pin-items'
import { PinnedIcon } from './pinned-icon'

/** The menu that the right button opens on something that is pinned to a page. */
export const usePinMenu = (workspaceId: string, page: PinPage, onOpen: (pin: Pin) => void) => {
  const set = useSetPin()
  const workspaceName = useWorkspaceName(workspaceId) ?? ''
  const [menu, setMenu] = useState<{ pin: Pin; x: number; y: number }>()
  return {
    openMenu: (event: MouseEvent, pin: Pin) => {
      event.preventDefault()
      setMenu({ pin, x: event.clientX, y: event.clientY })
    },
    menu: (
      <>
        {set.error && <Banner>{errorWords(set.error)}</Banner>}
        {menu && (
          <ContextMenu label={`Actions for ${menu.pin.title}`} at={menu} onClose={() => setMenu(undefined)}>
            <MenuItem icon={<PinnedIcon pin={menu.pin} />} name="Open" onAction={() => onOpen(menu.pin)} />
            <PinItems
              workspaceName={workspaceName}
              pages={[page]}
              isPinned={() => true}
              onPin={(page, isPinned) =>
                set.mutate({ workspaceId, projectId: menu.pin.projectId, id: menu.pin.id, page, isPinned })
              }
            />
          </ContextMenu>
        )}
      </>
    )
  }
}
