import type { KeyboardEvent } from 'react'

import type { BoardState } from '../state/use-board-state'

/** Notes whether a key is for the text: an open menu of it takes the key first, and so does an input method. */
export const hearOfText = ({ target, nativeEvent }: KeyboardEvent, { isForText }: BoardState) => {
  isForText.current = nativeEvent.isComposing || (target as Element).hasAttribute('aria-activedescendant')
}
