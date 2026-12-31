import type { Root, RootContent } from 'hast'

import { isDiagram } from '@components/diagram'
import { recordAt } from '@components/links'
import { codeIn } from './code-in'
import { linkAlone } from './links'

const isPicture = (node: RootContent) => {
  if (node.type !== 'element') {
    return false
  }
  const code = node.tagName === 'pre' ? codeIn(node) : undefined
  return code ? isDiagram(code.language, code.text) : node.tagName === 'p' && !!recordAt(linkAlone(node)?.href)
}

/** Parts a text into its first drawing, which is a diagram or a live part such as a canvas, and all else that it says. */
export const pictureIn = ({ children }: Root): { readonly words: Root; readonly picture?: Root } => {
  const at = children.findIndex(isPicture)
  // Each has nodes of its own, because the renderer changes the ones it is given.
  const tree = (children: RootContent[]): Root => ({ type: 'root', children: structuredClone(children) })
  return at < 0 ? { words: tree(children) } : { words: tree(children.toSpliced(at, 1)), picture: tree([children[at]]) }
}
