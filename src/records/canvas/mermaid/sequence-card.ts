import { drawSequence, withoutFence } from '@components/diagram-text'
import { upToGrid } from '../geometry'

/** The room that a card has around its text. */
const AROUND = { x: 2 * 18, y: 2 * 14 } as const

/** The text of a card that shows a sequence diagram, and the size that shows it whole. */
export const sequenceCard = (text: string) => {
  const { width, height } = drawSequence(text)
  return {
    text: `\`\`\`mermaid\n${withoutFence(text).trim()}\n\`\`\``,
    width: upToGrid(width + AROUND.x),
    height: upToGrid(height + AROUND.y)
  }
}
