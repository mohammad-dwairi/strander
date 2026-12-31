import type { List, ListItem, Paragraph, Root, RootContent, Table } from 'mdast'

import { recordAt, type WebForm } from '@components/links'
import { isSlow } from '../slow-words'
import { answerIn, isDrawn, type TableLook, type TableWords } from '../table'
import { factIn, isBoldAlone, verdictIn } from './facts'
import { type Answer, type Note, noteKinds, type Step } from './part'
import { partsOf, plainWords, UNANSWERED, webPartsOf, words } from './parts-of'

/** An element of its own among those that Markdown makes. */
const element = (hName: string, hProperties: Readonly<Record<string, string>>, children: readonly unknown[]) =>
  // The one that makes elements takes any node that says what it becomes.
  ({ type: 'box', data: { hName, hProperties }, children }) as unknown

const drawnNote = ({ kind, fold, title, body }: Note) => {
  const name = title.length > 0 ? title : words(noteKinds[kind].name)
  if (!fold) {
    return element('aside', { dataNote: kind }, [
      element('div', {}, [element('div', { dataTitle: '' }, name), ...body])
    ])
  }
  return element('details', { dataNote: kind, dataFold: fold }, [
    element('summary', { dataTitle: '' }, name),
    element('div', {}, body)
  ])
}

const drawnVerdict = (paragraph: Paragraph) => {
  const [first, ...rest] = paragraph.children
  const isBold = first?.type === 'strong' && first.children.length === 1
  const text = isBold ? first.children[0] : first
  if (text?.type !== 'text') {
    return paragraph
  }
  const length = verdictIn(text.value, isBold)
  if (length === 0) {
    return paragraph
  }
  const verdict = words(text.value.slice(0, length))
  const others = words(text.value.slice(length))
  return {
    ...paragraph,
    children: [element('span', { dataVerdict: '' }, verdict), ...others, ...rest]
  }
}

const drawnFact = (item: ListItem) => {
  const [line, ...others] = item.children
  const text = line?.type === 'paragraph' ? line.children[0] : undefined
  const isPlain = item.checked === null || item.checked === undefined
  if (others.length > 0 || text?.type !== 'text' || !isPlain) {
    return undefined
  }
  const { children } = line as Paragraph
  const fact = factIn(text.value)
  if (!fact) {
    return undefined
  }
  const confidence = children.length === 1 ? fact.confidence : undefined
  return {
    ...item,
    spread: false,
    data: { hProperties: confidence ? { dataConfidence: confidence } : {} },
    children: [
      {
        type: 'paragraph',
        children: [
          element('span', { dataName: '' }, words(text.value.slice(0, fact.name))),
          ...words(text.value.slice(fact.name)),
          ...children.slice(1)
        ]
      }
    ]
  }
}

/** The facts of an answer: a list at its end in which each line has a name, such as "Decided: 11 December". */
export const factsIn = (node?: RootContent) => {
  if (node?.type !== 'list' || node.ordered) {
    return undefined
  }
  const children = node.children.map(drawnFact)
  if (children.includes(undefined)) {
    return undefined
  }
  return {
    ...(node satisfies List),
    spread: false,
    data: { hProperties: { dataFacts: '' } },
    children
  }
}

const drawnAnswer = ({ question, body }: Answer) => {
  const facts = factsIn(body.at(-1))
  const [first, ...rest] = facts ? body.slice(0, -1) : body
  const isOpen = !first
  const start = first?.type === 'paragraph' ? drawnVerdict(first) : first
  return element('section', { dataAnswer: isOpen ? 'open' : 'given', ariaLabel: 'Answer' }, [
    ...(question.length > 0 ? [element('div', { dataTitle: '' }, question)] : []),
    ...(isOpen ? [element('div', { dataUnanswered: '' }, words(UNANSWERED))] : [start, ...rest]),
    ...(facts ? [facts] : [])
  ])
}

const drawnComparison = (table: Table): RootContent => {
  const chosen = table.children[0].children.findIndex(isBoldAlone)
  const rows = table.children.map((row, at) => ({
    ...row,
    children: row.children.map((cell, column) => {
      const [first, ...rest] = cell.children
      const answer = at > 0 && column > 0 && first?.type === 'text' ? answerIn(first.value) : undefined
      const children = answer
        ? [
            element(
              'span',
              { dataSays: answer.says },
              words((first as { value: string }).value.slice(0, answer.length))
            ),
            ...words((first as { value: string }).value.slice(answer.length)),
            ...rest
          ]
        : cell.children
      const hProperties = column === chosen ? { dataChosen: '' } : {}
      return { ...cell, data: { hProperties }, children }
    })
  }))
  return {
    ...table,
    data: { hProperties: { dataComparison: '' } },
    children: rows
  } as unknown as RootContent
}

const drawnTable = (table: Table, look: TableLook) => {
  if (!isDrawn(look)) {
    return drawnComparison(table)
  }
  const words: TableWords = {
    rows: table.children.map(({ children }) => children.map((cell) => plainWords(cell))),
    hrefs: table.children.slice(1).map(({ children }) =>
      children
        .flatMap((cell) => cell.children)
        .map((one) => (one.type === 'link' ? one.url : undefined))
        .find(recordAt)
    )
  }
  if (words.rows.flat().some(isSlow)) {
    return table
  }
  // Whoever draws it shows the table when what is in it cannot be drawn.
  return element('figure', { dataLook: look, dataWords: JSON.stringify(words) }, [table])
}

/** A paragraph that says what the link in it is drawn as. */
const drawnWebLink = (node: RootContent, as: WebForm) =>
  ({ ...node, data: { hProperties: { dataWeb: as } } }) as unknown as RootContent

const drawnSteps = (steps: readonly Step[]) =>
  element(
    'ol',
    { dataSteps: '' },
    steps.map(({ title, body }) =>
      element('li', {}, [
        ...(title.length > 0 ? [element('div', { dataTitle: '' }, title)] : []),
        ...webPartsOf(body).map(({ node, as }) => (as ? drawnWebLink(node, as) : node))
      ])
    )
  )

/** Puts the notes, the answers, the walkthroughs and the looks of the tables of a text into its tree as what they are drawn with. */
export const drawBoxes = (tree: Root, text: string) => {
  tree.children = partsOf(tree, text).map(({ node, note, answer, steps, look, as }) => {
    if (note) {
      return drawnNote(note)
    }
    if (answer) {
      return drawnAnswer(answer)
    }
    if (steps) {
      return drawnSteps(steps)
    }
    if (as) {
      return drawnWebLink(node, as)
    }
    return look ? drawnTable(node as Table, look) : node
  }) as RootContent[]
}
