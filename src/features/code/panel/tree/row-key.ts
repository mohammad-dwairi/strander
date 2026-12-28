import type { KeyboardEvent } from 'react'

import { actionIn } from '@components/keymap'
import { asksForMenu } from '@components/lists'

/** What a key asks to do with a row of the code, or nothing for one that has no task here. */
export const rowKeyOf = (event: KeyboardEvent): 'menu' | 'delete' | 'rename' | 'open' | undefined => {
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
  return isAlone && key === 'Enter' ? 'open' : undefined
}
