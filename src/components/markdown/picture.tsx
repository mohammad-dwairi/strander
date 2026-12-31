import { createContext, type FC, type ReactNode, use } from 'react'

import type { Props } from './elements'
import { Address } from './links'

/**
 * Draws an image of a text: `address` is where it is, as the text says it, `says` what it shows, in words that can be
 * empty, and `width` how wide it is, in pixels, when the text says it. Without it nothing is loaded for a text, and an image is its words and its address.
 */
export const DrawImage = createContext<((address: string, says: string, width?: number) => ReactNode) | undefined>(
  undefined
)

export const Picture: FC<Props<'img'>> = ({ src, alt = '', width }) => {
  const draw = use(DrawImage)
  if (draw && src) {
    return draw(src, alt, width as number | undefined)
  }
  const words = alt || 'Image'
  return (
    <Address to={src} words={words}>
      {words}
    </Address>
  )
}
