import type { PhrasingContent } from 'mdast'
import type { Mark, Node } from 'prosemirror-model'

import { marks, nodes, schema } from '../../schema'
import type { Source } from './source'

/** Reads the words of a block with their marks. `isInside` says that it is in a list or a quote. */
export type ReadInline = (content: readonly PhrasingContent[], outer: readonly Mark[], isInside: boolean) => Node[]

/** `keepsLines` says whether each line of a paragraph stays one. */
export const inlineReader = ({ written, asWritten }: Source, keepsLines: boolean): ReadInline => {
  const inline: ReadInline = (content, outer, isInside) => {
    const within = (node: { children: PhrasingContent[] }, mark: Mark) =>
      inline(node.children, mark.addToSet(outer), isInside)
    const words = (value: string, of = outer) => (value ? [schema.text(value, of)] : [])
    return content.flatMap((node): Node[] => {
      switch (node.type) {
        case 'text': {
          if (!keepsLines) {
            return words(node.value.replaceAll('\n', ' '))
          }
          return node.value
            .split('\n')
            .flatMap((line, place) => [
              ...(place > 0 ? [nodes.line_end.create({ isSoft: true }, null, outer)] : []),
              ...words(line)
            ])
        }
        case 'strong':
          return within(node, marks.strong.create())
        case 'emphasis':
          return within(node, marks.emphasis.create())
        case 'delete':
          return within(node, marks.strike.create())
        case 'inlineCode':
          return words(node.value, marks.code.create().addToSet(outer))
        case 'break':
          return [nodes.line_end.create(null, null, outer)]
        case 'link': {
          // An address without signs around it is a link wherever it stands. The parser finds some only afterwards, and
          // tells no position of these.
          if (!node.position || !/^[<[]/.test(written(node))) {
            return inline(node.children, outer, isInside)
          }
          const { url: href, title = null } = node
          return within(node, marks.link.create({ href, title }))
        }
        default:
          return words(asWritten(node, isInside), marks.literal.create().addToSet(outer))
      }
    })
  }

  return inline
}
