import type { FC } from 'react'

import { chooseCable, chooseTexture, chooseWidth, useAppearance, widths } from '@components/appearance'
import { Icon, MenuItem, MenuSection, Submenu } from '@components/controls'

/** How documents look unless one says something else for itself. */
export const DocumentChoices: FC = () => {
  const { hasTexture, hasCable, width } = useAppearance()
  return (
    <Submenu icon={<Icon name="document" />} name="Document defaults">
      <MenuItem id="texture" name="Paper texture" isCurrent={hasTexture} onAction={() => chooseTexture(!hasTexture)} />
      <MenuItem id="cable" name="Cable to what it shows" isCurrent={hasCable} onAction={() => chooseCable(!hasCable)} />
      <MenuSection title="Width">
        {widths.map(({ id, name }) => (
          <MenuItem key={id} id={id} name={name} isCurrent={id === width} onAction={() => chooseWidth(id)} />
        ))}
      </MenuSection>
    </Submenu>
  )
}
