import { type FC, useSyncExternalStore } from 'react'

import { Icon, MenuItem, MenuLine } from '@components/controls'
import type { Look } from '@ipc/types/look'
import { type Draft, lookOf } from '@records/item'
import type { ItemActionsProps } from './item-actions'
import { LookItem } from './look-item'
import { ScreensItem } from './screens-item'

type ShowItemsProps = Pick<ItemActionsProps, 'id' | 'writings' | 'onPresent' | 'onCopyOut' | 'file'>

/** How the open item is shown: to others, in its look, or as its file. */
export const ShowItems: FC<ShowItemsProps> = ({ id, writings, onPresent, onCopyOut, file }) => {
  const draft = useSyncExternalStore(writings.subscribe, writings.all).get(id)?.draft
  const content = draft?.content
  const look = content && lookOf(content)
  const chooseLook = (look: Look) => writings.change(id, { ...draft!, content: { ...content!, look } } as Draft)
  return (
    <>
      {onPresent && (
        <>
          <MenuItem icon={<Icon name="present" />} name="Present" keysOf="present" onAction={onPresent} />
          {content?.kind === 'document' && (
            <ScreensItem
              current={content.screens}
              onChoose={(screens) => writings.change(id, { ...draft!, content: { ...content, screens } })}
            />
          )}
        </>
      )}
      {look && <LookItem look={look} onChoose={chooseLook} />}
      {file && (
        <MenuItem
          icon={<Icon name="code" />}
          name={file.isShown ? 'Hide file' : 'Show file'}
          onAction={file.onToggle}
        />
      )}
      {onCopyOut && <MenuItem icon={<Icon name="download" />} name="Save a copy…" onAction={onCopyOut} />}
      {(onPresent || look || onCopyOut || file) && <MenuLine />}
    </>
  )
}
