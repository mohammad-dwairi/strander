import { createContext } from 'react'

import type { LiveControls, LivePart } from '@components/links'

/** The address of the link that a part is, and what can be done with it where the text is written. */
export const Controls = createContext<Partial<LiveControls> & LivePart>({
  href: '',
  words: ''
})
