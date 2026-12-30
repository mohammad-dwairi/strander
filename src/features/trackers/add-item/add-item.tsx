import type { FC } from 'react'

import { NewLine, type NewLineProps } from '../new-line'
import { MOST_TITLE } from '../ticket'
import { FirstItem, type FirstItemProps } from './first-item'

export interface AddItemProps extends Pick<NewLineProps, 'isOpen' | 'onOpenChange' | 'onAdd'> {
  /** What says how to begin, in the one place of a tracker where its first item goes. */
  readonly first?: Pick<FirstItemProps, 'of' | 'words'>
}

/** What adds an item to a list or a column by its title. */
export const AddItem: FC<AddItemProps> = ({ first, ...line }) =>
  first && !line.isOpen ? (
    <FirstItem {...first} onAdd={() => line.onOpenChange(true)} />
  ) : (
    <NewLine label="Add an item" placeholder="What needs doing?" maxLength={MOST_TITLE} {...line} />
  )
