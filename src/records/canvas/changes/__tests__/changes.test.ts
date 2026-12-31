import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import type { Canvas } from '@ipc/types/canvas'
import type { CanvasChanges } from '@ipc/types/canvas-changes'
import type { CanvasNode } from '@ipc/types/canvas-node'
import type { NewPart } from '@ipc/types/new-part'
import type { PartChange } from '@ipc/types/part-change'
import type { PartKind } from '@ipc/types/part-kind'
import { doTouch, isWithin } from '../../geometry/box'
import { curveBetween, endsOf } from '../../geometry/curve'
import { changed } from '../changes'

const nothing: Canvas = { nodes: [], edges: [], background: 'dots' }

const counter = () => {
  let last = 0
  return () => `new ${++last}`
}

const part = (key: string, kind: PartKind, more: Partial<NewPart> = {}) =>
  ({ key, kind, text: key, ...more }) as NewPart

const line = (from: string, to: string, more = {}) => ({ from, to, ...more }) as CanvasChanges['add_lines'][number]

const to = (id: string, change: Partial<PartChange>) => ({ id, ...change }) as PartChange

const make = (canvas: Canvas, changes: Partial<CanvasChanges>, newId = counter()) =>
  changed(
    canvas,
    {
      ...{ remove: [], change_parts: [], change_lines: [] },
      ...{
        add_parts: [],
        add_lines: [],
        diagram: null,
        tidy: false,
        background: null
      },
      ...changes
    },
    newId
  )

const wordsOf = (node: CanvasNode) =>
  node.type === 'shape'
    ? node.name
    : node.type === 'group'
      ? node.label
      : node.type === 'item'
        ? node.itemId
        : node.text

const named = (canvas: Canvas, words: string) => canvas.nodes.find((node) => wordsOf(node) === words)!

/** Whether nothing covers another thing, but a group what is in it. */
const isClear = ({ nodes }: Canvas) =>
  nodes.every((one, at) =>
    nodes
      .slice(at + 1)
      .every(
        (other) =>
          !doTouch(one, other) ||
          (one.type === 'group' && isWithin(other, one)) ||
          (other.type === 'group' && isWithin(one, other))
      )
  )

const flow = 'flowchart TD\n  A[Basket] --> B{Paid?}\n  B -->|Yes| C[Send it]'

describe('a canvas that is changed from outside', () => {
  it('should get a diagram of a text, and the next one beside it', () => {
    const newId = counter()
    const first = make(nothing, { diagram: flow }, newId)
    const both = make(first, { diagram: 'erDiagram\n  ORDER ||--o{ LINE : has' }, newId)

    expect(first.nodes.map(wordsOf)).toEqual(['Basket', 'Paid?', 'Send it'])
    expect(both.nodes.slice(0, 3)).toEqual(first.nodes)
    expect(both.nodes).toHaveLength(5)
    expect(isClear(both)).toBe(true)
  })

  it('should get a sequence as a card', () => {
    const canvas = make(nothing, {
      diagram: 'sequenceDiagram\n  Page->>Core: read'
    })

    expect(canvas.nodes).toMatchObject([{ type: 'text' }])
    expect(wordsOf(canvas.nodes[0])).toContain('```mermaid')
  })

  it('should put what is new beside what it is joined to, and leave all else', () => {
    const newId = counter()
    const before = make(nothing, { diagram: flow }, newId)
    const sent = named(before, 'Send it')
    const after = make(
      before,
      {
        add_parts: [part('Tell them', 'process'), part('Why', 'note')],
        add_lines: [
          line(sent.id, 'Tell them', { label: 'then' }),
          line('Why', 'Tell them', { dashed: true, to_end: 'none' })
        ]
      },
      newId
    )

    expect(after.nodes.slice(0, 3)).toEqual(before.nodes)
    expect(after.edges.slice(0, 2)).toEqual(before.edges)
    expect(isClear(after)).toBe(true)
    const told = named(after, 'Tell them')
    expect(Math.abs(told.y - sent.y)).toBeLessThan(400)
    expect(after.edges.find(({ label }) => label === 'then')).toMatchObject({
      fromNode: sent.id,
      toNode: told.id,
      toEnd: 'arrow'
    })
    expect(
      after.edges.find(({ toNode, fromNode }) => [toNode, fromNode].includes(named(after, 'Why').id))
    ).toMatchObject({ style: 'dashed', toEnd: 'none' })
  })

  it('should put parts into new groups, and groups into each other', () => {
    const canvas = make(nothing, {
      add_parts: [
        part('Service', 'group'),
        part('Data', 'group', { group: 'Service' }),
        part('Orders', 'database', { group: 'Data' }),
        part('API', 'component', { group: 'Service' }),
        part('Web', 'process')
      ],
      add_lines: [line('Web', 'API'), line('API', 'Orders')]
    })

    const service = named(canvas, 'Service')
    expect(isWithin(named(canvas, 'Data'), service)).toBe(true)
    expect(isWithin(named(canvas, 'Orders'), named(canvas, 'Data'))).toBe(true)
    expect(isWithin(named(canvas, 'API'), service)).toBe(true)
    expect(doTouch(named(canvas, 'Web'), service)).toBe(false)
    expect(isClear(canvas)).toBe(true)
  })

  it('should add to a group that is there, which grows with it', () => {
    const newId = counter()
    const before = make(
      nothing,
      {
        add_parts: [
          part('Outer', 'group'),
          part('Inner', 'group', { group: 'Outer' }),
          part('One', 'card', { group: 'Inner' })
        ]
      },
      newId
    )
    const inner = named(before, 'Inner').id
    const after = make(
      before,
      {
        add_parts: ['Two', 'Three'].map((key) => part(key, 'card', { group: inner }))
      },
      newId
    )

    for (const words of ['One', 'Two', 'Three']) {
      expect(isWithin(named(after, words), named(after, 'Inner'))).toBe(true)
    }
    expect(isWithin(named(after, 'Inner'), named(after, 'Outer'))).toBe(true)
    expect(isClear(after)).toBe(true)
  })

  it('should change one side of a part and leave the other as it is, off the grid too', () => {
    const step: CanvasNode = {
      type: 'shape',
      id: 'pay',
      x: 13,
      y: 7,
      width: 104,
      height: 44,
      colour: null,
      shape: 'process',
      name: 'Pay',
      stereotype: '',
      fields: [],
      methods: []
    }
    const after = make({ ...nothing, nodes: [step] }, { change_parts: [to('pay', { x: 200, width: 200 })] })

    expect(after.nodes).toEqual([{ ...step, x: 200, width: 200 }])
  })

  it('should draw a group around what is there', () => {
    const newId = counter()
    const before = make(nothing, { diagram: flow }, newId)
    const around = ['Basket', 'Paid?'].map((name) => named(before, name).id)
    const after = make(before, { add_parts: [part('Checkout', 'group', { around })] }, newId)

    const group = named(after, 'Checkout')
    for (const id of around) {
      expect(
        isWithin(
          after.nodes.find((node) => node.id === id)!,
          group
        )
      ).toBe(true)
    }
    expect(after.nodes.filter((node) => node !== group)).toEqual(before.nodes)
  })

  it('should change what is written, and make a shape large enough for it', () => {
    const newId = counter()
    const before = make(
      nothing,
      {
        add_parts: [part('Order', 'class', { fields: ['+id'] })]
      },
      newId
    )
    const { id } = before.nodes[0]
    const after = make(before, {
      change_parts: [
        to(id, {
          ...{ text: 'Purchase', kind: null, stereotype: null },
          ...{ fields: ['+id', '+total'], methods: ['+pay()'], color: 'green' }
        })
      ]
    })

    expect(after.nodes).toMatchObject([
      {
        ...{ id, name: 'Purchase', colour: 'green' },
        ...{ fields: ['+id', '+total'], methods: ['+pay()'] }
      }
    ])
    expect(after.nodes[0].height).toBeGreaterThan(before.nodes[0].height)
  })

  it('should take away a part with its lines', () => {
    const before = make(nothing, { diagram: flow })
    const after = make(before, { remove: [named(before, 'Paid?').id] })

    expect(after.nodes.map(wordsOf)).toEqual(['Basket', 'Send it'])
    expect(after.edges).toEqual([])
  })

  it.each<[Partial<CanvasChanges>, RegExp]>([
    [{ remove: ['gone'] }, /has the id “gone”/],
    [{ add_lines: [line('a', 'b')] }, /“a” is neither the key/],
    [{ add_parts: [part('a', 'card'), part('a', 'card')] }, /Two parts have the key “a”/],
    [{ add_parts: [part('a', 'card'), part('b', 'card', { group: 'a' })] }, /“a” is no group/],
    [
      {
        add_parts: [part('a', 'group', { group: 'b' }), part('b', 'group', { group: 'a' })]
      },
      /cannot be in itself/
    ],
    [{ add_parts: [part('a', 'card', { fields: ['x'] })] }, /have rows/],
    [{ add_parts: [part('a', 'card'), part('b', 'group', { around: ['a'] })] }, /“a” is no part of this canvas/],
    [{ add_parts: [part('a', 'item')] }, /names its `item`/],
    [
      {
        add_parts: Array.from({ length: 501 }, (_, at) => part(`${at}`, 'card'))
      },
      /has no room/
    ],
    [{ diagram: 'flowchart TD\n  a[' }, /^Line 2: /]
  ])('should be refused with the reason: %#', (changes, why) => {
    expect(() => make(nothing, changes)).toThrow(why)
  })

  it('should put new things beside the lines that are there, and not over them', () => {
    const before = make(nothing, {
      diagram: 'flowchart TD\n a[Price] --> b{Paid?} -->|no| c[Again] --> b'
    })
    const paid = named(before, 'Paid?')

    const after = make(before, {
      add_parts: [part('After', 'group'), part('Send', 'process', { group: 'After' })],
      add_lines: [line(paid.id, 'Send')]
    })

    const group = named(after, 'After')
    const again = named(after, 'Again')
    const loop = after.edges.find((edge) => edge.fromNode === again.id)!
    const ends = endsOf(loop, again, paid)
    const { middle } = curveBetween(ends.from, ends.to, loop.bends)
    expect(doTouch({ ...middle, width: 1, height: 1 }, group)).toBe(false)
  })

  it('should put a part where it is asked to, with what is in it', () => {
    const { nodes, ...rest } = make(nothing, {
      add_parts: [part('After', 'group'), part('Send', 'page', { group: 'After', paper: 'light' })]
    })
    const before = { ...rest, nodes }
    const [group, page] = [named(before, 'After'), named(before, 'Send')]

    const after = make(before, {
      background: 'plain',
      change_parts: [to(group.id, { x: group.x + 400 }), to(page.id, { width: 10, height: 603, paper: 'dark' })]
    })

    expect(after.background).toBe('plain')
    expect(named(after, 'After').x).toBe(group.x + 400)
    expect(named(after, 'Send')).toMatchObject({
      ...{ x: page.x + 400, width: 320, height: 600, paper: 'dark' }
    })
    expect(() =>
      make(before, {
        change_parts: [to(group.id, { paper: 'dark' })]
      })
    ).toThrow('Only a page')
  })
})

describe('what the core runs of the page', () => {
  it('should be the code that is here, which `pnpm board` writes', async () => {
    const { build } = await import('vite')
    const built = await build({
      configFile: 'vite.board.config.ts',
      build: { write: false }
    })
    const [{ output }] = built as unknown as [{ readonly output: readonly { readonly code: string }[] }]

    expect(readFileSync('crates/board/src/engine/board.js', 'utf8')).toBe(output[0].code)
  })
})
