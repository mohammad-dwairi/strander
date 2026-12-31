import { describe, expect, it } from 'vitest'

import { isGraph } from '@components/diagram-text/source'
import type { ShapeNode } from '@ipc/types/shape-node'
import { doTouch, isWithin } from '../../geometry/box'
import type { Parts } from '../../state/parts'
import { readDiagram } from '../read'

const shapesOf = ({ nodes }: Parts) => nodes.filter((node) => node.type === 'shape')

const groupsOf = ({ nodes }: Parts) => nodes.filter((node) => node.type === 'group')

const named = (canvas: Parts, name: string) => shapesOf(canvas).find((node) => node.name === name)!

/** Each line as the names that it joins, with what it says. */
const linesOf = (canvas: Parts) => {
  const names = new Map(
    canvas.nodes.map((node) => [
      node.id,
      node.type === 'group' ? node.label : (node as ShapeNode).name || (node as ShapeNode).shape
    ])
  )
  return canvas.edges.map(({ fromNode, toNode, fromEnd, toEnd, style, label }) =>
    [names.get(fromNode), fromEnd, style, toEnd, names.get(toNode), ...(label ? [label] : [])].join(' ')
  )
}

describe('a flowchart', () => {
  it('should have a shape for each kind of bracket', () => {
    const canvas = readDiagram(
      `flowchart LR
        a([Begin]) --> b{Paid?} --> c[(Orders)]
        d[/Print/] & e((1)) --> f["A (long) name<br/>in two lines"]
        g --> h@{ shape: cyl, label: "Kept" }`
    )

    expect(shapesOf(canvas).map(({ shape, name }) => `${shape}: ${name}`)).toEqual([
      'terminal: Begin',
      'decision: Paid?',
      'database: Orders',
      'data: Print',
      'circle: 1',
      'process: A (long) name\nin two lines',
      'process: g',
      'database: Kept'
    ])
  })

  it('should have every kind of line, with its words', () => {
    const canvas = readDiagram(
      `graph TD; a-->b; b -->|yes| c; c -- no --> d; d -.-> e; e --- f; f <--> g; g == so ==> h; a ~~~ h`
    )

    expect(linesOf(canvas)).toEqual([
      'a none solid arrow b',
      'b none solid arrow c yes',
      'c none solid arrow d no',
      'd none dashed arrow e',
      'e none solid none f',
      'f arrow solid arrow g',
      'g none solid arrow h so'
    ])
  })

  it('should put what is in a subgraph into a group, and groups into each other', () => {
    const canvas = readDiagram(
      `flowchart TB
        subgraph api [The service]
          subgraph data
            db[(DB)]
          end
          orders --> db
        end
        web --> api`
    )
    const [service, data] = groupsOf(canvas)

    expect(service.label).toBe('The service')
    expect(isWithin(data, service)).toBe(true)
    expect(isWithin(named(canvas, 'DB'), data)).toBe(true)
    expect(isWithin(named(canvas, 'orders'), service)).toBe(true)
    expect(doTouch(named(canvas, 'web'), service)).toBe(false)
    expect(linesOf(canvas)).toContain('web none solid arrow The service')
  })

  it('should leave out how something looks, and what a press on it does', () => {
    const canvas = readDiagram(
      `---
title: Styles
---
%%{init: {"theme": "dark"}}%%
flowchart TD
  a:::hot --> b
  %% a comment
  classDef hot fill:#f00
  style a fill:#f00
  click a "javascript:alert(1)"
  linkStyle 0 stroke:#f00`
    )

    expect(linesOf(canvas)).toEqual(['a none solid arrow b'])
  })
})

describe('a class diagram', () => {
  it('should have classes with their rows, and what each line between them means', () => {
    const canvas = readDiagram(
      `classDiagram
        class Payment { 
          <<interface>>
          +pay(amount: Money) Receipt
        }
        class Order {
          +lines: List~Line~
        }
        Order : +place() void
        Payment <|.. Card
        Animal <|-- Duck
        Order "1" *-- "1..*" Line : has
        Order o-- Note
        Order --> Payment
        Order ..> Bank`
    )

    expect(named(canvas, 'Payment')).toMatchObject({
      shape: 'class',
      stereotype: 'interface',
      fields: [],
      methods: ['+pay(amount: Money) Receipt']
    })
    expect(named(canvas, 'Order')).toMatchObject({
      fields: ['+lines: List<Line>'],
      methods: ['+place() void']
    })
    expect(linesOf(canvas)).toEqual([
      'Payment triangle dashed none Card',
      'Animal triangle solid none Duck',
      'Order diamond solid none Line has',
      'Order hollowDiamond solid none Note',
      'Order none solid open Payment',
      'Order none dashed open Bank'
    ])
    expect(canvas.edges[2]).toMatchObject({ fromLabel: '1', toLabel: '1..*' })
  })
})

describe('tables', () => {
  it('should have their columns, and how many rows belong to each other', () => {
    const canvas = readDiagram(
      `erDiagram
        CUSTOMER ||--o{ ORDER : places
        ORDER }|..o| ADDRESS : "goes to"
        CUSTOMER {
          uuid id PK "never changes"
          string name
        }`
    )

    expect(named(canvas, 'CUSTOMER')).toMatchObject({
      shape: 'entity',
      fields: ['id: uuid  PK', 'name: string']
    })
    expect(linesOf(canvas)).toEqual([
      'CUSTOMER one solid zeroOrMore ORDER places',
      'ORDER oneOrMore dashed zeroOrOne ADDRESS goes to'
    ])
  })
})

describe('a state diagram', () => {
  it('should begin and end within each state that has states', () => {
    const canvas = readDiagram(
      `stateDiagram-v2
        [*] --> Open
        Open --> Paid : pay
        state Paid {
          [*] --> Packing
          Packing --> [*]
        }
        state "Sent back" as back
        Paid --> back
        note right of back
          The money
          goes back
        end note
        back --> [*]`
    )

    expect(
      shapesOf(canvas)
        .map(({ shape }) => shape)
        .toSorted()
    ).toEqual(['end', 'end', 'note', 'start', 'start', 'state', 'state', 'state'])
    expect(linesOf(canvas)).toContain('Open none solid arrow Paid pay')
    expect(named(canvas, 'The money\ngoes back').shape).toBe('note')
    expect(isWithin(named(canvas, 'Packing'), groupsOf(canvas)[0])).toBe(true)
  })
})

describe('a text that is no diagram', () => {
  it('should be told from one that is, also in a block of code', () => {
    expect(isGraph('```mermaid\nflowchart TD\n  a --> b\n```')).toBe(true)
    expect(isGraph('erDiagram\n  A ||--|| B : is')).toBe(true)
    expect(isGraph('Graphs are nice.')).toBe(false)
    expect(isGraph('pie title Pets')).toBe(false)
  })

  it.each([
    ['flowchart TD\n  a --> b\n  a --> ', /^Line 3: a line leads to nothing/],
    ['flowchart TD\n  a[Open --> b', /^Line 2: “\[Open/],
    ['flowchart TD\n  subgraph one\n  a --> b', /“one” has no “end”/],
    ['classDiagram\n  class A {\n  +x', /^Line 2: the class “A” has no “}”/],
    ['classDiagram\n  what is this', /^Line 2: “what is this” is no class/],
    ['erDiagram\n  A {\n  id\n  }', /^Line 3: “id” is no column/],
    ['stateDiagram-v2\n  }', /^Line 2: “}” closes no state/],
    ['flowchart TD', /nothing in this diagram/],
    ['pie\n  a: 1', /^Line 1: a diagram begins with/],
    [
      `flowchart TD\n${Array.from({ length: 501 }, (_, at) => `n${at}`).join('\n')}`,
      /^Line 502: a canvas has room for 500 parts/
    ],
    [
      `flowchart TD\n${Array.from({ length: 501 }, (_, at) => `subgraph s${at}\nend`).join('\n')}`,
      /^Line 1002: a canvas has room for 500 parts/
    ],
    [
      'flowchart TD\n  subgraph a\n  subgraph b\n  subgraph a\n  x\n  end\n  end\n  end',
      /^Line 4: “a” cannot be within/
    ],
    [
      `flowchart TD\n${Array.from({ length: 21 }, (_, at) => `subgraph s${at}`).join('\n')}`,
      /^Line 22: there are more than 20 groups within each other/
    ],
    ['stateDiagram-v2\n  state a {\n  state a {\n  x\n  }\n  }', /^Line 3: “a” cannot be within/]
  ])('should say which line is wrong: %#', (text, message) => {
    expect(() => readDiagram(text)).toThrow(message)
  })

  it('should be refused soon when it is made to take long', () => {
    const start = performance.now()
    for (const line of [
      `a${' -'.repeat(900)}`,
      `a -- ${'- '.repeat(900)}`,
      `a[${'['.repeat(1900)}`,
      `"${'" "'.repeat(400)}`
    ]) {
      for (const kind of ['flowchart TD', 'classDiagram', 'erDiagram', 'stateDiagram-v2']) {
        try {
          readDiagram(`${kind}\n${line}`)
        } catch {
          // Whatever it says of it, it has to say it soon.
        }
      }
    }

    expect(performance.now() - start).toBeLessThan(1_000)
  })
})
