import { type FC, use } from 'react'

import { LiveContext } from '@components/links'
import type { Props } from './elements'
import { linkAlone } from './link-alone'
import { Tops } from './tops'

/** A paragraph, or what it leads to when it is a link alone. */
export const Paragraph: FC<Props<'p'>> = ({ node, children }) => {
  const live = use(LiveContext)
  const isTop = use(Tops).has(node)
  const part = live && isTop ? linkAlone(node) : undefined
  const drawn = part && live?.draw(part)
  return drawn ? <div data-part="">{drawn}</div> : <p>{children}</p>
}
