import { InputRule, inputRules, textblockTypeInputRule, wrappingInputRule } from 'prosemirror-inputrules'
import type { MarkType } from 'prosemirror-model'
import { type Command, type EditorState, Selection, type Transaction } from 'prosemirror-state'

import { isOwn, webAddress } from '@components/links'
import type { Fold, NoteKind } from '@components/markdown'
import { note, turnInto } from '../commands'
import type { Level } from '../kinds'
import { marks, nodes, taskAttrs } from '../schema'

/** Words between two signs, such as `**bold**`, once the second sign is there. */
const between = (sign: string, mark: MarkType) => {
  const one = `\\${[...sign].join('\\')}`
  const no = `[^\\s\\${sign[0]}]`
  return new RegExpRule(new RegExp(`(?:^|[\\s(])${one}(${no}(?:[^\\${sign[0]}]*${no})?)${one}$`), sign, mark)
}

class RegExpRule extends InputRule {
  constructor(match: RegExp, sign: string, mark: MarkType) {
    super(
      match,
      (state, found, start, end) => {
        const open = start + found[0].indexOf(sign)
        const { tr } = state
        // The last letter of the second sign is typed, and not in the text yet.
        tr.delete(end - sign.length + 1, end)
        tr.delete(open, open + sign.length)
        tr.addMark(open, open + found[1].length, mark.create())
        return tr.removeStoredMark(mark)
      },
      { inCodeMark: false }
    )
  }
}

const link = new InputRule(
  /\[([^[\]]+)\]\(([^\s()]+)\)$/,
  (state, [, words, href], start, end) => {
    if (!webAddress(href) && !isOwn(href)) {
      return null
    }
    // Only the signs around the words go, so that the words keep how they look.
    const tr = state.tr.delete(start + 1 + words.length, end).delete(start, start + 1)
    tr.addMark(start, start + words.length, marks.link.create({ href }))
    // What comes next is as the signs were, and not as the last word.
    return tr.setStoredMarks(state.storedMarks ?? state.selection.$from.marks())
  },
  { inCodeMark: false }
)

/** What a command makes of the line once the signs at its start are gone. */
const afterSigns = (state: EditorState, start: number, end: number, command: Command): Transaction => {
  const tr = state.tr.delete(start, end)
  command(state.apply(tr), (step) => {
    step.steps.forEach((each) => tr.step(each))
    tr.setSelection(Selection.fromJSON(tr.doc, step.selection.toJSON()))
  })
  return tr
}

const task = new InputRule(/^\[( |x|)\]\s$/i, (state, found, start, end) => {
  const { $from } = state.selection
  if ($from.parent.type !== nodes.paragraph) {
    return null
  }
  const isDone = found[1].toLowerCase() === 'x'
  const tr = afterSigns(state, start, end, turnInto.tasks)
  const { $from: $in } = tr.selection
  const depth = $in.depth - 1
  if ($in.node(depth).type !== nodes.list_item) {
    return null
  }
  return tr.setNodeMarkup($in.before(depth), null, taskAttrs(isDone))
})

/** The first line of a note as GitHub and Obsidian have it, also in a quote. */
const noteSign = new InputRule(
  /^\[!(note|tip|important|warning|caution)\]([-+]?)\s$/i,
  (state, [, kind, fold], start, end) => {
    if (state.selection.$from.parent.type !== nodes.paragraph) {
      return null
    }
    const command = note(kind.toLowerCase() as NoteKind, fold as Fold)
    return afterSigns(state, start, end, command)
  }
)

/** The signs of Markdown, each of which becomes what it stands for as soon as it is typed, or at Return: see `enter`. */
export const markdownRules = (level: Level) =>
  inputRules({
    rules: [
      textblockTypeInputRule(/^(#{1,6})\s$/, nodes.heading, ([, signs]) => ({
        level: Math.max(level, Math.min(signs.length, 3))
      })),
      wrappingInputRule(/^[-*+]\s$/, nodes.bullet_list),
      wrappingInputRule(
        /^(\d{1,9})[.)]\s$/,
        nodes.ordered_list,
        ([, start]) => ({ start: Number(start) }),
        ([, start], before) => before.childCount + (before.attrs.start as number) === Number(start)
      ),
      wrappingInputRule(/^>\s$/, nodes.blockquote),
      task,
      noteSign,
      link,
      between('**', marks.strong),
      between('__', marks.strong),
      between('~~', marks.strike),
      between('*', marks.emphasis),
      between('_', marks.emphasis),
      between('`', marks.code)
    ]
  })
