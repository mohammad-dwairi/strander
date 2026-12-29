import type { FC } from 'react'

import { TextField } from '@components/controls'

interface NameProps {
  readonly value: string
  readonly onChange: (name: string) => void
}

export const Name: FC<NameProps> = (props) => (
  <TextField
    {...props}
    label="Name"
    validate={(name) => (name.trim() ? null : 'Give the workspace a name.')}
    maxLength={80}
    autoFocus
  />
)
