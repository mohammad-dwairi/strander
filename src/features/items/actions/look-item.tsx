import type { FC } from 'react'

import { useAppearance, widths } from '@components/appearance'
import { Icon, MenuItem, MenuSection, Submenu } from '@components/controls'
import type { Look } from '@ipc/types/look'

const switches = [
  { value: true, name: 'On' },
  { value: false, name: 'Off' }
] as const

/** What the person chooses of the look of one document. */
const looks = [
  { of: 'texture', name: 'Paper texture', choices: switches },
  { of: 'cable', name: 'Cable to what it shows', choices: switches },
  {
    of: 'width',
    name: 'Width',
    choices: widths.map(({ id, name }) => ({ value: id, name }))
  }
] as const satisfies readonly {
  of: keyof Look
  name: string
  choices: readonly { value: Look[keyof Look]; name: string }[]
}[]

interface LookItemProps {
  readonly look: Look
  readonly onChoose: (look: Look) => void
}

/** Chooses how one document looks, or leaves it to what the person has for all. */
export const LookItem: FC<LookItemProps> = ({ look, onChoose }) => {
  const { hasTexture, hasCable, width } = useAppearance()
  const defaults = { texture: hasTexture, cable: hasCable, width }
  return (
    <Submenu icon={<Icon name="palette" />} name="Look">
      {looks.map(({ of, name, choices }) => {
        const usual = choices.find(({ value }) => value === defaults[of])!
        return (
          <MenuSection key={of} title={name}>
            {[
              {
                value: undefined,
                name: `Default (${usual.name.toLowerCase()})`
              },
              ...choices
            ].map(({ value, name }) => (
              <MenuItem
                key={name}
                id={`${of} ${String(value)}`}
                name={name}
                isCurrent={value === look[of]}
                onAction={() => onChoose({ ...look, [of]: value })}
              />
            ))}
          </MenuSection>
        )
      })}
    </Submenu>
  )
}
