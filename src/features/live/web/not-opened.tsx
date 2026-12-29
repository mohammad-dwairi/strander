import type { FC } from 'react'

import { Dialog } from '@components/controls'
import type { CommandError } from '@ipc/types/command-error'
import { errorWords } from '@records/words'

interface NotOpenedProps {
  readonly error: CommandError
  readonly onClose: () => void
}

/** Says why no browser opened. */
export const NotOpened: FC<NotOpenedProps> = ({ error, onClose }) => (
  <Dialog title="The page did not open" leave="Close" isAlert onClose={onClose}>
    <p>{errorWords(error)}</p>
  </Dialog>
)
