import type { Command } from 'prosemirror-state'

import type { IconName } from '@components/controls'
import { factIn, type NoteKind, noteKinds } from '@components/markdown'
import { addFact, changeNote, unbox } from '../../commands'
import { isBox, nodes, type Unit } from '../../schema'
import { toNumbers } from '../../steps'

export interface BoxAction {
  readonly name: string
  readonly icon: IconName
  readonly command: Command
}

const today = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' })

/** What can be done with a note: to make another kind of it, to fold it, and to leave its words alone. */
const noteActions = ({ at, node }: Unit): readonly BoxAction[] => {
  const { fold, kind } = node.attrs
  const kinds = (['note', 'tip', 'warning'] satisfies NoteKind[]).filter((other) => other !== kind)
  return [
    ...kinds.map((kind) => ({ ...noteKinds[kind], command: changeNote(at, { kind }) })),
    fold
      ? { name: 'Always open', icon: 'chevron-down', command: changeNote(at, { fold: '' }) }
      : { name: 'Fold', icon: 'chevron-right', command: changeNote(at, { fold: '-' }) }
  ]
}

/** The facts that an answer does not have yet. */
const answerActions = ({ at, node }: Unit): readonly BoxAction[] => {
  const isThere = (name: string) =>
    node.lastChild!.children.some(({ textContent }) => {
      const fact = factIn(textContent)
      return fact && textContent.slice(0, fact.name) === name
    })
  const actions: BoxAction[] = []
  if (!isThere('Confidence:')) {
    actions.push({ name: 'Add confidence', icon: 'target', command: addFact(at, 'Confidence', 'medium') })
  }
  if (!isThere('Decided:')) {
    const day = today.format(new Date())
    actions.push({ name: 'Add decision date', icon: 'clock', command: addFact(at, 'Decided', day) })
  }
  return actions
}

/** What can be done with a note, an answer or a step beside its words. */
export const boxActions = (unit: Unit): readonly BoxAction[] => {
  const { at, node } = unit
  if (node.type === nodes.step) {
    return [{ name: 'Turn into numbered list', icon: 'numbers', command: toNumbers(at) }]
  }
  if (!isBox(node)) {
    return []
  }
  return [
    ...(node.type === nodes.note ? noteActions(unit) : answerActions(unit)),
    { name: 'Turn into text', icon: 'text', command: unbox(at) }
  ]
}
