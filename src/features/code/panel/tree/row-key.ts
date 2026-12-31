import type { KeyboardEvent } from 'react'

import { actionIn } from '@components/keymap'
import { asksForMenu } from '@components/lists'

/** What is done with the selected rows. */
export type RowKey = 'delete' | 'rename' | 'copy' | 'paste'

/** The keys that copy and paste everywhere on a Mac, which a person cannot change. */
const clipboardKeyOf = ({ altKey, ctrlKey, key, metaKey, shiftKey }: KeyboardEvent) => {
  if (!metaKey || altKey || ctrlKey || shiftKey) {
    return undefined
  }
  return ({ c: 'copy', v: 'paste' } as const)[key]
}

/** What a key asks to do with a row of the code, or nothing for one that has no task here. */
export const rowKeyOf = (event: KeyboardEvent): 'menu' | 'open' | RowKey | undefined => {
  if (asksForMenu(event)) {
    return 'menu'
  }
  const action = actionIn('contents', event)
  const { altKey, ctrlKey, key, metaKey, shiftKey } = event
  const isAlone = !(altKey || ctrlKey || metaKey || shiftKey)
  if (action === 'delete' || (isAlone && (key === 'Backspace' || key === 'Delete'))) {
    return 'delete'
  }
  if (action === 'rename') {
    return 'rename'
  }
  return clipboardKeyOf(event) ?? (isAlone && key === 'Enter' ? 'open' : undefined)
}
