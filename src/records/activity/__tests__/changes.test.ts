import { expect, it } from 'vitest'

import type { Activity } from '@ipc/types/activity'
import type { CanvasEdge } from '@ipc/types/canvas-edge'
import type { CanvasNode } from '@ipc/types/canvas-node'
import type { Did } from '@ipc/types/did'
import type { ItemDetails } from '@ipc/types/item-details'
import { didWords, hasTexts, shownOf } from '../activity-words'
import { blocksOf } from '../blocks'
import { changedNodes } from '../canvas-parts'
import { addedBy, changedParts } from '../changed-parts'

const goals = (text: string, title = 'Under 400 ms'): ItemDetails => ({
  title,
  content: { kind: 'document', text, screens: 'headings' }
})

it('should give the parts that changed alone, with what is new and what is gone', () => {
  const states = {
    of: 'item' as const,
    before: goals('Price\n\nTax'),
    after: goals('Price\n\nKeep it open\n\nTax', 'Under 300 ms')
  }

  const parts = changedParts(states)

  expect(parts.map(({ name }) => name)).toEqual(['Name', 'Text'])
  expect(parts[1].before.map(({ isChanged }) => isChanged)).toEqual([false, false])
  expect(parts[1].after.map(({ isChanged }) => isChanged)).toEqual([false, true, false])
  expect(addedBy(states)).toEqual(
    new Map([
      ['Name', ['Under300ms']],
      ['Text', ['Keepitopen']]
    ])
  )
})

it('should find the one line that changed in a long page', () => {
  const page = (changed: string): ItemDetails => ({
    title: 'Report',
    content: {
      kind: 'page',
      html: Array.from({ length: 1000 }, (_, at) => (at === 500 ? changed : `<p>${at}</p>`)).join('\n')
    }
  })

  const [{ before, after }] = changedParts({ of: 'item', before: page('<p>Old</p>'), after: page('<p>New</p>') })

  const changed = [before, after].map((rows) => rows.filter(({ isChanged }) => isChanged).map(({ text }) => text))
  expect(changed).toEqual([['<p>Old</p>'], ['<p>New</p>']])
})

const box = { x: 0, y: 0, width: 160, height: 60, colour: null }

const shape = (id: string, name: string, { x = 0, methods = [] as string[] } = {}): CanvasNode => ({
  ...{ type: 'shape', shape: 'process', id, name, stereotype: '' },
  ...{ ...box, x, fields: [], methods }
})

const line = (id: string, label: string): CanvasEdge => ({
  ...{ id, label, fromNode: 'a', toNode: 'b', colour: null, style: 'solid' },
  ...{ fromSide: 'right', toSide: 'left', fromEnd: 'none', toEnd: 'arrow' },
  ...{ fromLabel: '', toLabel: '', bends: [] }
})

const canvas = (nodes: CanvasNode[], edges: CanvasEdge[]): ItemDetails => ({
  title: 'Checkout',
  content: { kind: 'canvas', background: 'dots', nodes, edges }
})

it('should say of a canvas which words changed, and not what moved', () => {
  const states = {
    of: 'item' as const,
    before: canvas([shape('a', 'Basket'), shape('b', 'Pay')], [line('l', '')]),
    after: canvas(
      [shape('b', 'Pay', { x: 900 }), shape('a', 'Full *basket*'), shape('c', 'Send', { methods: ['+ send()'] })],
      [line('l', ''), line('m', 'yes')]
    )
  }

  const changed = changedParts(states).map(({ name, after }) => [
    name,
    ...after.filter(({ isChanged }) => isChanged).map(({ text }) => text)
  ])

  const basket = String.raw`Step: Full \*basket\*`
  const send = `Step: Send\n\n${String.raw`- \+ send()`}`
  expect(changed).toEqual([
    ['Cards and shapes', basket, send],
    ['Lines', `${basket} → Step: Pay (yes)`]
  ])
  expect(changedNodes(states)).toEqual(['a', 'c'])
})

it('should have no words of a canvas in which things only moved', () => {
  const states = {
    of: 'item' as const,
    before: canvas([shape('a', 'Basket')], []),
    after: canvas([shape('a', 'Basket', { x: 300 })], [])
  }

  expect(changedParts(states)).toEqual([])
  expect(changedNodes(states)).toEqual([])
})

it('should keep code with blank lines in it whole', () => {
  expect(blocksOf('One\ntwo\n\n\n```\na\n\nb\n```\nThree')).toEqual(['One\ntwo', '```\na\n\nb\n```\nThree'])
})

const did = (id: number, app: string | null, what: Did, of = 'one', undoneBy: number | null = null): Activity => ({
  ...{ id, app, projectId: null, undoneBy, isKept: false },
  at: '2026-12-01T08:00:00Z',
  place: { in: 'item', id: of, kind: 'document', title: of },
  did: what
})

it('should show what the person did in a row, and what an app wrote at once, as one line', () => {
  const change: Did = { do: 'change', parts: ['steps'] }
  const all = [
    did(9, null, change),
    did(8, null, change),
    did(7, null, change, 'two'),
    did(6, 'Codex', change),
    did(5, 'Codex', { do: 'create' }),
    did(4, 'Codex', change, 'two'),
    did(3, 'Codex', change, 'two')
  ]

  expect(shownOf(all).map(({ id }) => id)).toEqual([9, 7, 5, 4, 3])
})

it('should name what was done', () => {
  const words = (what: Did) => didWords(did(1, null, what))
  const ofTicket = (what: Did) =>
    didWords({
      ...did(1, null, what),
      place: {
        ...{ in: 'ticket', id: 't', trackerId: 'r', kind: 'task' },
        ...{ title: 'Pay', name: 'PAY-12' }
      }
    })

  expect(words({ do: 'change', parts: ['title'] })).toBe('Renamed it')
  expect(ofTicket({ do: 'move-to', column: 'Doing' })).toBe('Moved PAY-12 to Doing')
  expect(ofTicket({ do: 'change', parts: ['due', 'labels'] })).toBe('Changed the due date and labels of PAY-12')
})

it('should say what was done around the items', () => {
  const says = (place: Activity['place'], did: Did) =>
    didWords({
      ...{ id: 1, app: 'Claude Code', projectId: null, at: '', place, did },
      undoneBy: null,
      isKept: false
    })
  const title = 'Payments'
  const project = { in: 'project' as const, id: 'p', title }
  const tracker = { in: 'tracker' as const, id: 't', title }
  const note = { in: 'pinnednote' as const, id: 'a', title }
  const reminder = { in: 'reminder' as const, id: 'r', title }

  expect([
    says(project, { do: 'change', parts: ['description', 'colour'] }),
    says(project, { do: 'change', parts: ['title'] }),
    says({ in: 'workspace' }, { do: 'sort' }),
    says(tracker, { do: 'use-sprints', isOn: true }),
    says(tracker, { do: 'start-sprint', sprint: 3 }),
    says(reminder, { do: 'change', parts: ['day'] }),
    says(reminder, { do: 'finish', isDone: true }),
    says(reminder, { do: 'move-into', folder: null }),
    says(note, { do: 'change', parts: ['title', 'text'] }),
    says(tracker, { do: 'pin', page: 'project' }),
    says(tracker, { do: 'unpin', page: 'home' }),
    says(project, { do: 'take-back', what: 'document' })
  ]).toEqual([
    'Changed the description and color',
    'Renamed it',
    'Sorted by name',
    'Turned on sprints',
    'Started Sprint 3',
    'Changed the day',
    'Marked it as done',
    'Moved it to the top level',
    'Changed the title and text',
    'Pinned it to the project’s home',
    'Unpinned it from the home page',
    'Deleted a document that it had created'
  ])
  expect(
    hasTexts({
      ...{
        id: 1,
        app: null,
        projectId: null,
        at: '',
        undoneBy: null,
        isKept: false
      },
      ...{ place: project, did: { do: 'change', parts: ['description'] } }
    })
  ).toBe(false)
})
