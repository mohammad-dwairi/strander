import type { FC } from 'react'

import { Icon, MenuItem, MenuLine, Submenu } from '@components/controls'
import type { ItemSummary } from '@ipc/types/item-summary'
import { KindIcon } from '@records/item'

export interface TourItemsProps {
  /** The tours of the project, the one that was changed last first. */
  readonly tours: readonly ItemSummary[]
  readonly onAdd: (tour: ItemSummary) => void
  /** Asks for a new tour that begins with the lines. */
  readonly onNew: () => void
}

/** What takes the lines of a menu into a tour. */
export const TourItems: FC<TourItemsProps> = ({ tours, onAdd, onNew }) => {
  const [last, ...others] = tours
  return (
    <>
      <MenuLine />
      {last && (
        <MenuItem icon={<KindIcon kind="tour" />} name={`Add to “${last.title}”`} onAction={() => onAdd(last)} />
      )}
      {others.length > 0 && (
        <Submenu icon={<Icon name="plus" />} name="Add to another tour">
          {others.map((tour) => (
            <MenuItem key={tour.id} icon={<KindIcon kind="tour" />} name={tour.title} onAction={() => onAdd(tour)} />
          ))}
        </Submenu>
      )}
      <MenuItem icon={<KindIcon kind="tour" />} name="New tour with these lines" onAction={onNew} />
    </>
  )
}
