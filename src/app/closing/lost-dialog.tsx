import type { FC } from 'react'

import { Dialog, type DialogProps } from '@components/controls'
import type { CommandError } from '@ipc/types/command-error'
import { errorWords } from '@records/words'
import { countOf, type Lost } from './lost'
import { LostWords } from './lost-words'

interface LostDialogProps extends Pick<
  DialogProps,
  'title' | 'action' | 'leave' | 'isPending' | 'onSubmit' | 'onClose'
> {
  /** Nothing when it stands there for an error alone. */
  readonly lost?: Lost
  /** What it all ends with, unless that is this window. */
  readonly end?: string
  /** Why the last try failed. */
  readonly error: CommandError | null
}

/** Asks before something is lost. */
export const LostDialog: FC<LostDialogProps> = ({ lost, end, error, ...dialog }) => (
  <Dialog
    {...dialog}
    isAlert
    kind="danger"
    about={lost && countOf(lost) > 1 ? 'These end with it. What you saved stays.' : undefined}
    problem={errorWords(error)}
  >
    {lost && <LostWords lost={lost} end={end} />}
  </Dialog>
)
