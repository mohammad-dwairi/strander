import { type FC, type ReactNode, useState } from 'react'

import { Dialog, TextArea, TextField } from '@components/controls'
import type { CommandError } from '@ipc/types/command-error'
import type { PinnedNoteDetails } from '@ipc/types/pinned-note-details'
import { errorWords } from '@records/words'

interface FormProps {
  readonly title: string
  readonly action: string
  /** What it does, for who writes the first one. */
  readonly about?: string
  /** How it will look, as it is typed. */
  readonly picture?: (details: PinnedNoteDetails) => ReactNode
  readonly details?: PinnedNoteDetails
  readonly isPending: boolean
  readonly error: CommandError | null
  readonly onSubmit: (details: PinnedNoteDetails) => void
  readonly onClose: () => void
}

export const Form: FC<FormProps> = ({ picture, details, error, onSubmit, ...dialog }) => {
  const [title, setTitle] = useState(details?.title ?? '')
  const [text, setText] = useState(details?.text ?? '')
  return (
    <Dialog
      {...dialog}
      top={picture?.({ title: title.trim(), text: text.trim() })}
      problem={error ? errorWords(error) : undefined}
      onSubmit={() => onSubmit({ title: title.trim(), text: text.trim() })}
    >
      <TextField
        label="Title"
        value={title}
        onChange={setTitle}
        validate={(title) => (title.trim() ? null : 'Give the note a title.')}
        maxLength={120}
        autoFocus
      />
      <TextArea label="Text" isOptional value={text} onChange={setText} maxLength={1000} />
    </Dialog>
  )
}
