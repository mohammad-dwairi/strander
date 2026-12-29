import type { FC } from 'react'

import { Dialog } from '@components/controls'
import type { CommandError } from '@ipc/types/command-error'
import { errorWords } from '@records/words'

export interface NotLinkedProps {
  readonly number: number
  readonly error: CommandError
  readonly onOpen: (number: number) => void
  readonly onClose: () => void
}

/** Says that a pull request is there, and that the item of a tracker does not lead to it. */
export const NotLinked: FC<NotLinkedProps> = ({ number, error, onOpen, onClose }) => (
  <Dialog
    title={`#${number} is on GitHub`}
    action={`Open #${number}`}
    leave="Close"
    problem={`It could not be linked to the item. ${errorWords(error)}`}
    onSubmit={() => onOpen(number)}
    onClose={onClose}
  >
    <p>The pull request was created. You can link it on its page.</p>
  </Dialog>
)
