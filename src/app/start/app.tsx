import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { type FC, useState } from 'react'
import { I18nProvider } from 'react-aria-components'

import { useContextMenu, usePressAfterDrag, useRefusedDrops } from '@app/pointer'
import { GraphContext } from '@components/diagram'
import { FailureLogContext } from '@components/failures'
import { useKeys } from '@components/keymap'
import { drawGraph } from '@features/canvas'
import { closeWindow, logError } from '@records/window'
import { KeptWindow } from './kept-window'
import { WindowError } from './window-error'

/** The core is on this Mac, so a call never waits for a network, and trying a failed read again changes nothing. */
const createCache = () =>
  new QueryClient({
    defaultOptions: {
      queries: { networkMode: 'always', retry: false },
      mutations: { networkMode: 'always' }
    }
  })

export const App: FC = () => {
  const [cache] = useState(createCache)
  // Here, so that they hold also while an error stands in for the window.
  useContextMenu()
  useRefusedDrops()
  usePressAfterDrag()
  // Where no tab is open to be closed.
  useKeys({ closeTab: closeWindow }, { isLast: true })
  return (
    <WindowError>
      <I18nProvider locale="en-GB">
        <QueryClientProvider client={cache}>
          <GraphContext value={drawGraph}>
            <FailureLogContext value={logError}>
              <KeptWindow />
            </FailureLogContext>
          </GraphContext>
        </QueryClientProvider>
      </I18nProvider>
    </WindowError>
  )
}
