import type { Node, ResolvedPos } from 'prosemirror-model'
import { Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'

import { sentencesOf } from '@components/sentences'
import styles from '../editor.module.css'
import { isList, nodes } from '../schema'

/** Sentences of a text that are marked, such as the ones that an app has just written. */
export interface Marked {
  /** The letters of each of them, as `newSentences` gives them. */
  readonly letters: ReadonlySet<string>
  /** Whose they are, which stands at the heading above them: "Claude Code wrote here". */
  readonly words: string
  /** The same with the time. */
  readonly title: string
}

interface Shown {
  readonly marked?: Marked
  readonly shown: DecorationSet
  /** When the text came on screen. */
  readonly since: number
}

/** What is marked this long after the text came on screen was written since, in milliseconds. */
const OPENING = 1000

const markedKey = new PluginKey<Shown>('marked')

/** Whether one of the sentences is in a block. */
const hasOneOf = (block: Node, letters: ReadonlySet<string>) =>
  block
    .textBetween(0, block.content.size, '\n', '\n')
    .split('\n')
    .some((line) => sentencesOf(line).some((sentence) => letters.has(sentence.letters)))

const listsAround = (place: ResolvedPos) =>
  Array.from({ length: place.depth + 1 }, (_, depth) => place.node(depth)).filter(isList).length

const note = ({ words, title }: Marked, isAlone: boolean) => {
  const shown = document.createElement('span')
  shown.className = styles.wrote
  shown.contentEditable = 'false'
  shown.textContent = words
  shown.title = title
  shown.toggleAttribute('data-alone', isAlone)
  return shown
}

const draw = (doc: Node, marked: Marked | undefined, isNew: boolean) => {
  if (!marked || marked.letters.size === 0) {
    return DecorationSet.empty
  }
  const shown: Decoration[] = []
  /** Where the note of the part goes, until it is there: at the end of its heading, or before a text without one. */
  let notedAt: number | undefined = 0
  doc.descendants((node, at) => {
    if (!node.isTextblock) {
      return
    }
    if (node.type === nodes.heading) {
      notedAt = at + node.nodeSize - 1
    }
    if (!hasOneOf(node, marked.letters)) {
      return
    }
    if (notedAt !== undefined) {
      const isAlone = notedAt === 0
      const options = { side: 1, ignoreSelection: true, key: marked.title }
      shown.push(Decoration.widget(notedAt, () => note(marked, isAlone), options))
      notedAt = undefined
    }
    shown.push(
      Decoration.node(at, at + node.nodeSize, {
        class: styles.marked,
        'data-marked': isNew ? 'new' : '',
        style: `--lists: ${listsAround(doc.resolve(at))}`
      })
    )
  })
  return DecorationSet.create(doc, shown)
}

/** Marks sentences of a text. It changes nothing of what is said. */
export const marked: Plugin<Shown> = new Plugin({
  key: markedKey,
  state: {
    init: (): Shown => ({ shown: DecorationSet.empty, since: performance.now() }),
    apply: (tr, before): Shown => {
      const said = tr.getMeta(markedKey) as { readonly marked?: Marked } | undefined
      if (!said && !tr.docChanged) {
        return before
      }
      const marked = said ? said.marked : before.marked
      const { since } = before
      return { marked, since, shown: draw(tr.doc, marked, performance.now() - since > OPENING) }
    }
  },
  props: {
    decorations: (state) => markedKey.getState(state)?.shown
  }
})

/** Says which sentences are marked from now on. */
export const mark = (view: EditorView, marked?: Marked) => {
  if (markedKey.getState(view.state)?.marked !== marked) {
    view.dispatch(view.state.tr.setMeta(markedKey, { marked }))
  }
}
