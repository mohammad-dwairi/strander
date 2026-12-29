import type { FC } from 'react'

import { chooseCodeTheme, chooseTheme, codeThemes, themes, useAppearance } from '@components/appearance'
import { Icon, MenuItem, Submenu } from '@components/controls'
import { Swatch } from './swatch'

/** The look of the app and that of code. */
export const ThemeChoices: FC = () => {
  const { theme, codeTheme } = useAppearance()
  return (
    <>
      <Submenu icon={<Icon name="palette" />} name="Appearance">
        {themes.map(({ id, name }) => (
          <MenuItem key={id} id={id} name={name} isCurrent={id === theme} onAction={() => chooseTheme(id)} />
        ))}
      </Submenu>
      <Submenu icon={<Icon name="code" />} name="Code theme">
        {codeThemes.map(({ id, name }) => (
          <MenuItem
            key={id}
            id={id}
            icon={<Swatch codeTheme={id} />}
            name={name}
            isCurrent={id === codeTheme}
            onAction={() => chooseCodeTheme(id)}
          />
        ))}
      </Submenu>
    </>
  )
}
