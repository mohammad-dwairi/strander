import type { FC, ReactNode } from 'react'

import { LiveParts } from '@features/live'
import type { FoundRecord } from '@ipc/types/found-record'
import type { ItemOfPlace } from '@ipc/types/item-of-place'
import type { Writings } from '@records/item'
import { FileLinks, type LinkedPlace } from './file-links'
import { useFileRoots } from './use-file-roots'

export interface ItemLinksProps {
  /** The item whose text it is. */
  readonly place: ItemOfPlace
  readonly writings: Writings
  readonly onOpenFile: (file: LinkedPlace, line?: number) => void
  readonly onOpenRecord: (record: FoundRecord) => void
  readonly children: ReactNode
}

/** Lets the text of an item lead to what is in Strander and to files of the Mac, and show it as it is now. */
export const ItemLinks: FC<ItemLinksProps> = ({ place, writings, onOpenFile, onOpenRecord, children }) => {
  const { roots, areAll } = useFileRoots(place)
  return (
    <FileLinks place={place} roots={roots} areAll={areAll} onOpen={onOpenFile}>
      <LiveParts place={place} roots={roots} writings={writings} onOpen={onOpenRecord}>
        {children}
      </LiveParts>
    </FileLinks>
  )
}
