import type { FC } from 'react'

import { type CodeMenu, TextItems } from '@components/code'
import { ContextMenu, Icon, MenuItem, MenuLine } from '@components/controls'
import type { CodeFiles } from '@records/codebase'
import { BlameItem } from './blame-item'
import { LineItems, type LineItemsProps } from './line-items'
import { OpenItems } from './open-items'

interface MenuOfCodeProps {
  readonly id: string
  readonly files: CodeFiles
  readonly path: string
  /** Where the person asked for it, and on what. */
  readonly menu: CodeMenu
  /** The name of the codebase or the linked folder that it is in, or nothing until that is read. */
  readonly folder?: string
  /** The last commit, and the file as that has it. */
  readonly head?: string | null
  readonly before?: string | null
  readonly hasApps: boolean
  /** Nothing for a file that no Git keeps, of which no change is marked. */
  readonly onShowDiff?: () => void
  readonly onOpenIn: (app: string) => void
  readonly forLines?: LineItemsProps['forLines']
  readonly onClose: () => void
}

/** The menu of the text of a file, or of what stands beside its lines. */
export const MenuOfCode: FC<MenuOfCodeProps> = ({
  id,
  files,
  path,
  menu,
  folder,
  head,
  before,
  hasApps,
  onShowDiff,
  onOpenIn,
  forLines,
  onClose
}) => {
  const { change, text } = menu
  return (
    <ContextMenu label={text ? 'Code' : 'Beside the lines'} at={menu.at} onClose={onClose}>
      {text && <TextItems text={text} onClose={onClose} />}
      {text && folder && (
        <LineItems
          text={text}
          file={`${folder}/${path}`}
          head={head}
          before={before}
          forLines={forLines}
          onClose={onClose}
        />
      )}
      {text && before != null && <MenuLine />}
      {change?.rollBack && (
        <MenuItem icon={<Icon name="rollback" />} name="Rollback" keysOf="rollbackLines" onAction={change.rollBack} />
      )}
      {change && <MenuItem icon={<Icon name="diff" />} name="Show diff" onAction={onShowDiff} />}
      {before != null && <BlameItem id={id} files={files} />}
      {text && hasApps && <MenuLine />}
      {text && <OpenItems onOpenIn={onOpenIn} />}
    </ContextMenu>
  )
}
