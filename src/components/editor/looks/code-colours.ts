import type { Node } from 'prosemirror-model'
import { Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'

import { type ColouredWord, hasColours, readLanguage, wordsOf } from '@components/code'
import { nodes } from '../schema'

/** The words of each block of code, which is another one as soon as it is written in. */
const known = new WeakMap<Node, readonly ColouredWord[]>()

const wordsIn = (block: Node) => {
  const before = known.get(block)
  if (before) {
    return before
  }
  const words = wordsOf(block.attrs.language as string, block.textContent)
  if (words) {
    known.set(block, words)
  }
  return words
}

const blocksIn = (doc: Node) => {
  const blocks: { readonly block: Node; readonly at: number }[] = []
  doc.descendants((block, at) => {
    if (block.type === nodes.code_block && block.attrs.language) {
      blocks.push({ block, at })
    }
    return !block.isTextblock
  })
  return blocks
}

const draw = (doc: Node) =>
  DecorationSet.create(
    doc,
    blocksIn(doc).flatMap(({ block, at }) =>
      (wordsIn(block) ?? []).map(({ from, to, className }) =>
        Decoration.inline(at + 1 + from, at + 1 + to, { class: className })
      )
    )
  )

const key = new PluginKey<DecorationSet>('code-colours')

/** The colours of code while it is written. They change nothing of what is said. */
export const codeColours: Plugin<DecorationSet> = new Plugin({
  key,
  state: {
    init: (_, { doc }) => draw(doc),
    apply: (tr, before) => (tr.docChanged || tr.getMeta(key) ? draw(tr.doc) : before)
  },
  props: { decorations: (state) => key.getState(state) },
  view: (view) => {
    const asked = new Set<string>()
    const ask = () => {
      for (const { block } of blocksIn(view.state.doc)) {
        const language = block.attrs.language as string
        if (!asked.has(language) && hasColours(language) && !wordsIn(block)) {
          asked.add(language)
          void readLanguage(language).then(() => {
            if (!view.isDestroyed) {
              view.dispatch(view.state.tr.setMeta(key, true))
            }
          })
        }
      }
    }
    ask()
    return { update: (_, before) => before.doc !== view.state.doc && ask() }
  }
})
