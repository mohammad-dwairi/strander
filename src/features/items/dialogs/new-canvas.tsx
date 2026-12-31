import { type FC, useState } from 'react'

import { Choices, Icon } from '@components/controls'
import type { Background } from '@ipc/types/background'
import { NewForm } from './new-form'
import type { NewItemProps } from './new-item'

const grounds = [
  { id: 'dots', name: 'Dots', icon: <Icon name="dots" /> },
  { id: 'plain', name: 'Plain', icon: <Icon name="card" /> }
] as const

/** Asks for a new canvas. */
export const NewCanvas: FC<NewItemProps> = (props) => {
  const [background, setBackground] = useState<Background>('dots')
  return (
    <NewForm
      {...props}
      sign={{ icon: 'canvas', of: 'canvas' }}
      about="Cards, shapes, and lines on a board without an end."
      contentOf={() => ({ kind: 'canvas', nodes: [], edges: [], background })}
    >
      <Choices label="Ground" value={background} onChange={setBackground} choices={grounds} />
    </NewForm>
  )
}
