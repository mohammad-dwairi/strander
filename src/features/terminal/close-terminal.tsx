import type { FC } from 'react'

import { Dialog } from '@components/controls'

interface CloseTerminalProps {
  /** The name of the terminal. */
  readonly name: string
  /** The program that ends with it, unless the system does not tell. */
  readonly program: string | null
  readonly onSubmit: () => void
  readonly onClose: () => void
}

/** Asks before a program ends with its terminal, and says which one. */
export const CloseTerminal: FC<CloseTerminalProps> = ({ name, program, ...props }) => (
  <Dialog title={`Close “${name}”?`} action="Close terminal" kind="danger" isPending={false} {...props}>
    <p>{program ? <strong>{program}</strong> : 'A program'} still runs in it, and ends with it.</p>
  </Dialog>
)
