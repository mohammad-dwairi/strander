import type { KeyboardEvent } from 'react'

import { actionIn, asksForMenu } from '@components/keymap'

/** What a key does with the row that has the focus. */
export const taskOf = (event: KeyboardEvent) => {
  if (asksForMenu(event)) {
    return 'menu'
  }
  const action = actionIn('contents', event)
  if (action === 'duplicate') {
    return 'copy'
  }
  if (action === 'openBeside' || action === 'present' || action === 'rename' || action === 'delete') {
    return action
  }
  return undefined
}
