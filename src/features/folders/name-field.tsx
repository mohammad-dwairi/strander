import type { FC } from 'react'

import { TextField } from '@components/controls'

interface NameFieldProps {
  readonly value: string
  readonly onChange: (name: string) => void
}

export const NameField: FC<NameFieldProps> = (props) => (
  <TextField
    {...props}
    label="Name"
    validate={(name) => (name.trim() ? null : 'Give the folder a name.')}
    maxLength={80}
    autoFocus
    isSelectedOnFocus
  />
)
