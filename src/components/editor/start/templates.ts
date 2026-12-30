import type { Node } from 'prosemirror-model'
import { type Command, TextSelection } from 'prosemirror-state'

import { nodes, schema, taskAttrs } from '../schema'
import { tableOf } from '../table'
import { createWriter } from '../text'

export interface Template {
  readonly name: string
  /** What a person finds in it. */
  readonly says: string
  /** Its blocks, and the one of them where the person writes first. */
  readonly make: () => { readonly blocks: readonly Node[]; readonly first: number }
}

const line = (words = '') => nodes.paragraph.create(null, words ? schema.text(words) : null)

const heading = (words: string) => nodes.heading.create({ level: 2 }, schema.text(words))

const tasks = () => {
  const task = () => nodes.list_item.create(taskAttrs(false), line())
  return nodes.bullet_list.create(null, [task(), task()])
}

/** A question that nobody answered yet. */
const openAnswer = (question: string, fact: string) =>
  nodes.answer.create(null, [
    nodes.question.create(null, schema.text(question)),
    line(),
    nodes.bullet_list.create(null, nodes.list_item.create(null, line(`${fact}:`)))
  ])

const comparison = (rows: readonly (readonly string[])[]) =>
  tableOf(
    rows.map((row) => row.map((words) => nodes.table_cell.create(null, words ? schema.text(words) : null))),
    'comparison'
  )

const step = (title: string) => nodes.step.create(null, [nodes.step_title.create(null, schema.text(title)), line()])

/**
 * What a document can start with: headings and empty places, so that there is next to nothing to delete. It is a text like
 * any other from then on, and nothing says which one it was.
 */
export const templates: readonly Template[] = [
  {
    name: 'Plan',
    says: 'Goal, approach, decisions, steps',
    make: () => ({
      blocks: [
        heading('Goal'),
        line(),
        heading('Approach'),
        line(),
        heading('Decisions'),
        line(),
        heading('Steps'),
        tasks(),
        heading('Open questions'),
        line()
      ],
      first: 1
    })
  },
  {
    name: 'Decision',
    says: 'The question, the options, the answer',
    make: () => ({
      blocks: [
        openAnswer('What has to be decided?', 'Needed by'),
        heading('Options'),
        comparison([
          ['', 'Option A', 'Option B'],
          ['Effort', '', ''],
          ['Risk', '', '']
        ]),
        heading('What follows from it'),
        line()
      ],
      first: 0
    })
  },
  {
    name: 'Meeting notes',
    says: 'What was said, and who does what',
    make: () => ({
      blocks: [heading('What we talked about'), line(), heading('Decided'), line(), heading('To do'), tasks()],
      first: 1
    })
  },
  {
    name: 'Walkthrough',
    says: 'Code, explained step by step',
    make: () => ({
      blocks: [line(), nodes.walkthrough.create(null, ['First', 'Then', 'At the end'].map(step))],
      first: 0
    })
  }
]

/** What a template says, as it is kept. */
export const textOf = ({ make }: Template) => createWriter(new Map())(nodes.doc.create(null, [...make().blocks]))

/** Puts a template in the place of a text without words. A question in it is selected, to be written over. */
export const startWith =
  ({ make }: Template): Command =>
  ({ doc, tr }, dispatch) => {
    const { blocks, first } = make()
    tr.replaceWith(0, doc.content.size, [...blocks])
    const at = blocks.slice(0, first).reduce((at, { nodeSize }) => at + nodeSize, 0)
    const isAnswer = blocks[first].type === nodes.answer
    const from = at + (isAnswer ? 2 : 1)
    const to = from + (isAnswer ? blocks[first].firstChild!.content.size : 0)
    tr.setSelection(TextSelection.create(tr.doc, from, to))
    dispatch?.(tr.scrollIntoView())
    return true
  }
