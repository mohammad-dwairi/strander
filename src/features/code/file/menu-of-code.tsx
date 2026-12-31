import type { FC } from 'react'

import { copyLink } from '@components/clipboard'
import { afterClosing, type CodeMenu, TextItems } from '@components/code'
import { ContextMenu, Icon, MenuItem, MenuLine } from '@components/controls'
import { fileAddress, withLines } from '@components/links'
import type { Codebase } from '@ipc/types/codebase'
import { codebaseName, type CodeFiles, nameOf } from '@records/codebase'
import { BlameItem } from './blame-item'
import { OpenItems } from './open-items'

interface MenuOfCodeProps {
  readonly id: string
  readonly files: CodeFiles
  readonly path: string
  /** Where the person asked for it, and on what. */
  readonly menu: CodeMenu
  /** Nothing until it is read, or for a file of a linked folder, which has no links yet. */
  readonly codebase?: Codebase
  /** The last commit, and the file as that has it. */
  readonly head?: string | null
  readonly before?: string | null
  readonly hasApps: boolean
  /** Nothing for a file that no Git keeps, of which no change is marked. */
  readonly onShowDiff?: () => void
  readonly onOpenIn: (app: string) => void
  readonly onClose: () => void
}

/** The menu of the text of a file, or of what stands beside its lines. */
export const MenuOfCode: FC<MenuOfCodeProps> = ({
  id,
  files,
  path,
  menu,
  codebase,
  head,
  before,
  hasApps,
  onShowDiff,
  onOpenIn,
  onClose
}) => {
  const { change, text } = menu
  return (
    <ContextMenu label={text ? 'Code' : 'Beside the lines'} at={menu.at} onClose={onClose}>
      {text && <TextItems text={text} onClose={onClose} />}
      {text && codebase && (
        <MenuItem
          icon={<Icon name="link" />}
          name={text.lines.from === text.lines.to ? 'Copy link to this line' : 'Copy link to these lines'}
          onAction={afterClosing(onClose, () =>
            copyLink(
              nameOf(path),
              withLines(fileAddress(`${codebaseName(codebase)}/${path}`), {
                ...text.lines,
                // Only what is committed can be compared with later.
                commit: head && before != null && text.isSameAs(before) ? head : undefined
              })
            )
          )}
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
