import type { FC } from 'react'

import { ClosingWindow, Updating } from '@app/closing'
import { useKeptOfWindow } from './use-kept-of-window'
import { Window } from './window'
import { WindowError } from './window-error'

/**
 * The window with what outlives a failure to draw it: after "Try again" the terminals and what is typed are there as before,
 * and the person is asked before they close it meanwhile.
 */
export const KeptWindow: FC = () => {
  const { onShow, isUpdating, endUpdating, ...kept } = useKeptOfWindow()
  const { writings, codeFiles, ticketWritings, terminals } = kept
  return (
    <>
      <WindowError>
        <Window {...kept} />
      </WindowError>
      <ClosingWindow
        writings={writings}
        codeFiles={codeFiles}
        ticketWritings={ticketWritings}
        terminals={terminals}
        onShow={onShow}
      />
      {isUpdating && (
        <Updating
          writings={writings}
          codeFiles={codeFiles}
          ticketWritings={ticketWritings}
          terminals={terminals}
          onClose={endUpdating}
        />
      )}
    </>
  )
}
