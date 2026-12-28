import type { Command } from 'prosemirror-state'
import type { FC } from 'react'

import { Icon, type IconName, MenuItem, Submenu } from '@components/controls'
import { drawTable, isDrawn, type TableLook } from '@components/markdown'
import { type CellPlace, showTableAs, wordsOf } from '../table'

const looks: readonly {
  look: TableLook | null
  name: string
  icon: IconName
}[] = [
  { look: null, name: 'Table', icon: 'table' },
  { look: 'comparison', name: 'Comparison', icon: 'comparison' },
  { look: 'bars', name: 'Bars', icon: 'bars' },
  { look: 'line', name: 'Line', icon: 'curve' },
  { look: 'numbers', name: 'Key numbers', icon: 'number' },
  { look: 'phases', name: 'Phases', icon: 'phases' }
]

export interface ShowAsProps {
  readonly place: Pick<CellPlace, 'table' | 'at'>
  readonly run: (command: Command) => void
}

/** What a table can be shown as with the numbers that it has. */
export const ShowAs: FC<ShowAsProps> = ({ place: { table, at }, run }) => {
  const words = wordsOf(table)
  const now = table.attrs.look as TableLook | null
  return (
    <Submenu icon={<Icon name="switch" />} name="Show as">
      {looks
        .filter(({ look }) => look === now || !isDrawn(look) || drawTable(look, words))
        .map(({ look, name, icon }) => (
          <MenuItem
            key={name}
            icon={<Icon name={icon} />}
            name={name}
            isCurrent={look === now}
            onAction={() => run(showTableAs(at, look))}
          />
        ))}
    </Submenu>
  )
}
