import { type FC, type ReactNode, useState } from 'react'

import { Dialog, TextArea, TextField } from '@components/controls'
import type { Colour } from '@ipc/types/colour'
import type { CommandError } from '@ipc/types/command-error'
import type { ProjectDetails } from '@ipc/types/project-details'
import { errorWords } from '@records/words'

interface FormProps {
  readonly title: string
  readonly action: string
  /** What a project is, for who makes one. */
  readonly about?: string
  /** The colour that is chosen, which the dialog has at once. */
  readonly colour: Colour
  /** What is typed so far, drawn beside it. */
  readonly picture?: (details: ProjectDetails) => ReactNode
  readonly details?: ProjectDetails
  /** What AI apps are told, when that is asked too. */
  readonly instructions?: (value: string, onChange: (value: string) => void) => ReactNode
  readonly isPending: boolean
  readonly error: CommandError | null
  /** What else is asked, after the description. */
  readonly more?: ReactNode
  readonly apart?: ReactNode
  readonly onSubmit: (details: ProjectDetails) => void
  readonly onClose: () => void
}

export const Form: FC<FormProps> = ({ details, error, instructions: field, more, picture, onSubmit, ...dialog }) => {
  const [name, setName] = useState(details?.name ?? '')
  const [description, setDescription] = useState(details?.description ?? '')
  const [instructions, setInstructions] = useState(details?.instructions ?? '')
  const typed = { name: name.trim(), description: description.trim(), instructions: instructions.trim() }
  return (
    <Dialog {...dialog} picture={picture?.(typed)} problem={errorWords(error)} onSubmit={() => onSubmit(typed)}>
      <TextField
        label="Name"
        value={name}
        onChange={setName}
        validate={(name) => (name.trim() ? null : 'Give the project a name.')}
        maxLength={80}
        autoFocus
      />
      <TextArea
        label="Description"
        isOptional
        rows={2}
        placeholder="What is this project about?"
        value={description}
        onChange={setDescription}
        maxLength={2000}
      />
      {field?.(instructions, setInstructions)}
      {more}
    </Dialog>
  )
}
