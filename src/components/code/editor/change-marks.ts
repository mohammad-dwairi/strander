import { isolateHistory } from '@codemirror/commands'
import { Chunk } from '@codemirror/merge'
import { StateEffect, StateField, Text } from '@codemirror/state'
import { type BlockInfo, type Command, EditorView, gutter, GutterMarker } from '@codemirror/view'

import { type Change, changesAt, exactly, rollbackOf } from '../changes'

/** How exactly texts are compared: on a large one that differs a lot it gives up in time, and marks more than it has to. */
export const COMPARING = { scanLimit: 500, timeout: 100 }

/** What was done to a line: it is new, it was another one, or something stood above it. */
export type LineChange = 'added' | 'modified' | 'removed'

interface Compared {
  readonly before: Text
  readonly chunks: readonly Chunk[]
  readonly changes: readonly Change[]
}

const comparedTo = (before: Text, now: Text, chunks: readonly Chunk[]) => ({
  before,
  chunks,
  changes: exactly(chunks, before, now)
})

const comparing = StateEffect.define<Text | undefined>()

export const compared = StateField.define<Compared | undefined>({
  create: () => undefined,
  update: (value, transaction) => {
    for (const effect of transaction.effects) {
      if (effect.is(comparing)) {
        const before = effect.value
        const { newDoc } = transaction
        return before && comparedTo(before, newDoc, Chunk.build(before, newDoc, COMPARING))
      }
    }
    if (!value || !transaction.docChanged) {
      return value
    }
    const { before, chunks } = value
    const { newDoc, changes } = transaction
    return comparedTo(before, newDoc, Chunk.updateB(chunks, before, newDoc, changes, COMPARING))
  }
})

/** What was done to a stretch of lines. */
export const changeOf = ({ fromA, toA, fromB, toB }: Change): LineChange =>
  fromA === toA ? 'added' : fromB === toB ? 'removed' : 'modified'

/** The change that is marked beside a line. */
export const changeBeside = (view: EditorView, { from }: BlockInfo) =>
  view.state.field(compared)?.changes.find(({ fromB, toB }) => from === fromB || (from > fromB && from < toB))

/** Shows that something of a change is on screen, or of none any more. */
export const pressing = StateEffect.define<Change | undefined>()

const pressed = StateField.define<Change | undefined>({
  create: () => undefined,
  update: (value, { effects, docChanged }) =>
    effects.findLast((effect) => effect.is(pressing))?.value ??
    (docChanged || effects.some((effect) => effect.is(pressing)) ? undefined : value)
})

class Mark extends GutterMarker {
  constructor(
    readonly change: LineChange,
    readonly isPressed = false
  ) {
    super()
  }
  override eq(other: Mark) {
    return other.change === this.change && other.isPressed === this.isPressed
  }
  override toDOM() {
    const mark = document.createElement('span')
    mark.className = 'cm-change'
    mark.dataset.change = this.change
    if (this.isPressed) {
      mark.dataset.pressed = ''
    }
    return mark
  }
}

const marks = {
  added: new Mark('added'),
  modified: new Mark('modified'),
  removed: new Mark('removed')
}

/** The marks beside the lines that are not as in the text that the editor is compared with. A press on one calls `onPress`. */
export const changeMarks = (onPress: (view: EditorView, line: BlockInfo, change: Change) => void) => [
  compared,
  pressed,
  gutter({
    class: 'cm-changes',
    lineMarker: (view, line) => {
      const change = changeBeside(view, line)
      if (!change) {
        return null
      }
      return change === view.state.field(pressed) ? new Mark(changeOf(change), true) : marks[changeOf(change)]
    },
    lineMarkerChange: ({ startState, state }) =>
      startState.field(compared) !== state.field(compared) || startState.field(pressed) !== state.field(pressed),
    domEventHandlers: {
      click: (view, line) => {
        const change = changeBeside(view, line)
        if (change) {
          onPress(view, line, change)
        }
        return change !== undefined
      }
    }
  }),
  EditorView.theme({
    '.cm-changes': { width: '12px' },
    '.cm-changes .cm-gutterElement': { display: 'flex' },
    '.cm-changes .cm-gutterElement:has(.cm-change)': { cursor: 'pointer' },
    '.cm-change': {
      width: '3px',
      marginLeft: '3px',
      background: 'var(--change)'
    },
    '.cm-changes .cm-gutterElement:hover .cm-change, .cm-changes .cm-change[data-pressed]': { width: '6px' },
    // Nothing of it is left, so it stands between two lines.
    '.cm-change[data-change=removed]': {
      width: '8px',
      height: '4px',
      marginTop: '-2px',
      borderRadius: '0 2px 2px 0'
    },
    '.cm-changes .cm-gutterElement:hover .cm-change[data-change=removed]': {
      width: '8px',
      height: '6px'
    }
  })
]

/** Compares the text of an editor with another one from now on, or with none. */
export const compareWith = (before?: string) =>
  comparing.of(before === undefined ? undefined : Text.of(before.split('\n')))

/** Puts changes back as they were, as one step that can be undone, and says whether there was anything to do. */
export const rollBack = (view: EditorView, wanted: readonly Change[]) => {
  const { doc, readOnly } = view.state
  const { before, changes = [] } = view.state.field(compared) ?? {}
  const there = wanted.filter((change) => changes.includes(change))
  if (readOnly || !before || there.length === 0) {
    return false
  }
  view.dispatch({
    changes: there.map((change) => rollbackOf(change, before, doc)),
    annotations: isolateHistory.of('full'),
    userEvent: 'revert'
  })
  return true
}

/** Puts back the changes that the cursor or the selection is in. */
export const rollBackHere: Command = (view) => {
  const { doc, selection } = view.state
  const { changes = [] } = view.state.field(compared) ?? {}
  return rollBack(view, changesAt(changes, 'b', doc, selection.ranges))
}

/** Puts the cursor at the next change, or at the one before, and goes on at the other end after the last one. */
export const stepChange =
  (by: 1 | -1): Command =>
  (view) => {
    const { doc, selection } = view.state
    const starts = (view.state.field(compared)?.changes ?? []).map(({ fromB }) => Math.min(fromB, doc.length))
    if (starts.length === 0) {
      return false
    }
    const here = doc.lineAt(selection.main.head).from
    const next =
      by > 0
        ? (starts.find((start) => start > here) ?? starts[0])
        : (starts.findLast((start) => start < here) ?? starts.at(-1)!)
    view.dispatch({
      selection: { anchor: next },
      effects: EditorView.scrollIntoView(next, { y: 'center' }),
      userEvent: 'select'
    })
    return true
  }
