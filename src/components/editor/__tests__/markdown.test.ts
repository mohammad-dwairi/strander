import type { Node } from 'prosemirror-model'
import { describe, expect, it } from 'vitest'

import { hostileSamples } from '@components/markdown/__tests__/hostile'
import { readSyntax } from '@components/markdown/tree/tree'
import { marks, nodes, schema, taskAttrs } from '../schema/schema'
import { open } from '../text/read'
import { createWriter } from '../text/write'

const read = (text: string, keepsLines = false) => open(text, readSyntax(text), { keepsLines, hasLive: true })

const write = (doc: Node) => createWriter(new Map())(doc)

const everything = `# A title

Setext
------

Some *emphasis*, __strong__, ~~gone~~ and \`code\`, \\*not a sign\\*.
The same paragraph, a [link](https://raft.github.io "Raft") and <https://web.invalid>
with an ![image](https://web.invalid/a.png), a <b>tag</b>, Vec<T> and a [named][raft] link[^1].

* one
* two
    1. deep
    2. deeper

      more of it
- another list
+ [ ] open
+ [x] done
+ [ ]

7) seven
8) eight

> quoted
lazily

    indented code

~~~ts title="x"
fenced
~~~
***

| a | b |
|---|:-:|
| 1 | 2 \\| 3 |

<div>
  html
</div>

> [!warning]- Not in *May*
> The invoices move then.
>
> - by hand

> [!NOTE]
> Lines
> of one

<!--answer-->

> **Does it hold?**
>
> **Yes.** By a
> margin.
>
> - Confidence: high

<!-- answer -->
> **Open?**
>
> - Needed by: May

<!-- answer -->

no quote

> \\[!NOTE]
> words

A paragraph right before a break
<!--pagebreak-->
and one right after.

- a list with a break

  <!-- pagebreak -->

- a list with a table

  | a |
  |---|
  | 1 |

<!-- comparison -->
|   | **Keep \`it\` open** | Pool |
|:--|:-:|--:|
| Faster | Yes, a \\| b |

<!--chart:bars-->
| a | b, ms
| - | -
| c | 1 | 2 |

<!--walkthrough-->
1. **It starts *here*.** With a
   second line.

   [Price.java](strander://code/shop/src/Price.java?at=c0ffee#L18-L23)
2. **Then**
   a
3. nothing bold
4.

1) another list
2) of two

[raft]: https://raft.github.io
[^1]: A note
    of two lines`

/** What a text says: its blocks, and its words with their marks, without blanks that Markdown does not keep. */
const plain = (node: Node): unknown => {
  if (node.isTextblock) {
    const pieces: [string, string][] = []
    node.forEach((child) => {
      // An address with signs around it says the same as one without.
      const names = child.marks
        .filter(({ attrs }) => attrs.href !== child.text)
        .map(({ type }) => type.name)
        .sort()
        .join()
      const text = child.isText ? child.text! : child.attrs.isSoft ? ' ' : '\n'
      for (const sign of node.type.spec.code ? [text] : text.split(/(\s+)/)) {
        const isBlank = !sign.trim() && !node.type.spec.code
        const name = isBlank ? '' : names
        const shown = isBlank ? ' ' : sign
        const last = pieces.at(-1)
        if (!sign) {
          continue
        }
        if (last?.[1] === name) {
          last[0] = (last[0] + shown).replace(node.type.spec.code ? /$^/ : / +/g, ' ')
        } else {
          pieces.push([shown, name])
        }
      }
    })
    if (!node.type.spec.code) {
      if (pieces[0]) {
        pieces[0][0] = pieces[0][0].trimStart()
      }
      const last = pieces.at(-1)
      if (last) {
        last[0] = last[0].trimEnd()
      }
    }
    return [node.type.name, node.attrs.level, pieces.filter(([text]) => text)]
  }
  if (node.type === nodes.live) {
    return [node.type.name, node.attrs.href, node.attrs.words]
  }
  const children = node.content.content
    .map(plain)
    .filter(
      (child) =>
        !(
          Array.isArray(child) &&
          ['paragraph', 'heading'].includes(child[0] as string) &&
          (child[2] as []).length === 0
        )
    )
  const { isDone, kind, fold, look } = node.attrs
  return [node.type.name, isDone, kind, fold, look, children]
}

describe('a text that is opened', () => {
  it.each([
    ['everything', everything],
    ['one that nobody closed', 'text\n\n```\ncode\n\nmore code'],
    ['indented code', '    one\n\n    two'],
    ['lines', 'one\ntwo  \nthree\n\n\n\nfour\t five'],
    ...hostileSamples.map(({ name, text }) => [name, text])
  ])('should be written back sign for sign: %s', (_, text) => {
    for (const keepsLines of [true, false]) {
      const { doc, origins } = read(text, keepsLines)
      doc.check()
      expect(createWriter(origins)(doc)).toBe(text)
    }
  })

  it('should keep every other block as it was written when one is changed', () => {
    const { doc, origins } = read(everything)
    const write = createWriter(origins)
    const blocks = doc.content.content
    const source = (node: Node) => origins.get(node)!.source

    blocks.forEach((changed, place) => {
      const other = nodes.paragraph.create(null, schema.text('Changed.'))
      const text = write(nodes.doc.create(null, blocks.with(place, other)))

      expect(text).toContain('Changed.')
      for (const block of blocks) {
        if (block !== changed && block.type !== nodes.code_block) {
          expect(text).toContain(source(block))
        }
      }
    })
  })

  it('should say the same when every block is written anew', () => {
    const { doc } = read(everything)

    const again = read(write(doc)).doc

    expect(plain(again)).toEqual(plain(doc))
  })

  it('should be as it was once a change is taken back', () => {
    const { doc, origins } = read('Some *words*\nof two lines')
    const same = schema.nodeFromJSON(doc.toJSON())

    expect(createWriter(origins)(same)).toBe('Some *words*\nof two lines')
  })

  it('should not take in what is written after code that has no end', () => {
    const { doc, origins } = read('```\ncode')
    const after = nodes.paragraph.create(null, schema.text('after'))

    const text = createWriter(origins)(doc.copy(doc.content.addToEnd(after)))

    expect(text).toBe('```\ncode\n```\n\nafter')
  })
})

const href = 'strander://item/0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f'

describe('a link that stands alone', () => {
  const live = `Before\n\n[Load *test*](<${href}>  "Why")\n\nAfter`

  it('should be a live part, and stay as it was written', () => {
    const { doc, origins } = read(live)

    const { type, attrs } = doc.child(1)
    expect(type.name).toBe('live')
    expect(attrs).toEqual({ href, words: 'Load test', title: 'Why', as: null })
    expect(createWriter(origins)(doc)).toBe(live)
  })

  it.each([
    `See [it](${href})`,
    `[it](${href}) and [that](${href})`,
    `- [it](${href})`,
    `> [it](${href})`,
    '[it](https://web.invalid/)',
    '[it](strander://nothing/of/that)'
  ])('should be a link in %s', (text) => {
    const { doc } = read(text)

    doc.descendants(({ type }) => {
      expect(type.name).not.toBe('live')
    })
  })

  it('should be a link in a text that shows none', () => {
    const { doc } = open(live, readSyntax(live), {
      keepsLines: false,
      hasLive: false
    })

    expect(doc.child(1).type.name).toBe('paragraph')
  })
})

describe('a link of the web', () => {
  const web = 'https://web.invalid/a?b=1'

  it.each([
    ['preview', 'whole'],
    ['card', 'card']
  ])('should be shown as a %s by the comment above it, and stay as it was written', (name, as) => {
    const text = `Before\n\n<!--Link:  ${name}-->\n[Raft](${web})\n\nAfter`
    const { doc, origins } = read(text)

    const { type, attrs } = doc.child(1)
    expect([type.name, attrs]).toEqual(['live', { href: web, words: 'Raft', title: null, as }])
    expect(doc.childCount).toBe(3)
    expect(createWriter(origins)(doc)).toBe(text)
    expect(write(doc)).toBe(`Before\n\n<!-- link: ${name} -->\n[Raft](${web})\n\nAfter`)
  })

  it('should be one in a step of a walkthrough too, and be read again as it is written', () => {
    const text = `<!-- walkthrough -->\n1. **Read**\n\n   <!-- link: preview -->\n   [Raft](${web})\n\n   Then go on.`
    const { doc } = read(text)

    expect(doc.child(0).child(0).child(1).attrs).toMatchObject({ href: web, as: 'whole' })
    const written = write(doc)
    expect(written).toContain(`<!-- link: preview -->\n   [Raft](${web})`)
    expect(read(written).doc.eq(doc)).toBe(true)
  })

  it('should keep an address that is its own words', () => {
    const { doc } = read(`<!-- link: card -->\n<${web}>`)
    expect(doc.child(0).attrs).toMatchObject({ href: web, words: web, as: 'card' })
    expect(read(write(doc)).doc.eq(doc)).toBe(true)
  })

  it.each([
    ['no comment', `[Raft](${web})`, ['paragraph']],
    ['another comment', `<!-- link: poster -->\n[Raft](${web})`, ['source', 'paragraph']],
    ['words beside it', `<!-- link: card -->\nSee [Raft](${web})`, ['source', 'paragraph']],
    ['a link of Strander', `<!-- link: card -->\n[It](${href})`, ['source', 'live']],
    ['another scheme', '<!-- link: card -->\n[It](file:///etc/passwd)', ['source', 'paragraph']],
    ['a quote around it', `> <!-- link: card -->\n> [Raft](${web})`, ['blockquote']]
  ])('should stay a link with %s', (_, text, types) => {
    const { doc, origins } = read(text)

    expect(doc.children.map(({ type }) => type.name)).toEqual(types)
    expect(createWriter(origins)(doc)).toBe(text)
  })

  it('should be a link below its comment in a text that shows none', () => {
    const text = `<!-- link: card -->\n[Raft](${web})\n\nAfter`
    const { doc, origins } = open(text, readSyntax(text), { keepsLines: false, hasLive: false })

    expect(doc.children.map(({ type }) => type.name)).toEqual(['source', 'paragraph', 'paragraph'])
    expect(createWriter(origins)(doc)).toBe(text)
  })
})

describe('a table', () => {
  it('should keep what it is shown as, and the side that each column is on', () => {
    const { doc } = read('<!--Chart : Bars-->\n| a | b, ms |\n|:--|--:|\n| c | 1 \\| 2 |\n| d |')
    doc.check()

    expect(write(doc)).toBe('<!-- chart: bars -->\n| a | b, ms |\n| :- | -: |\n| c | 1 \\| 2 |\n| d | |')
  })

  it.each([
    ['a comment that says something else', '<!-- chart: pie -->\n| a |\n| - |'],
    ['a comment on its own', '<!-- comparison -->\n\na'],
    ['a row with more cells than names', '| a |\n| - |\n| 1 | 2 |']
  ])('should be kept as it was written with %s', (_, text) => {
    const { doc, origins } = read(text)
    expect(doc.firstChild!.type.name).toBe('source')
    expect(createWriter(origins)(doc)).toBe(text)
  })
})

describe('a note and an answer', () => {
  const names = (text: string) => read(text).doc.children.map(({ type }) => type.name)

  it.each([
    ['a note', '> [!NOTE]\n> a', ['note']],
    ['a note with nothing in it', '> [!TIP]', ['note']],
    ['one with a blank line', '> [!Warning] b\n>\n> a', ['note']],
    ['an answer', '<!-- answer -->\n> **a**\n>\n> b', ['answer']],
    ['an answer with nothing in it', '<!-- answer -->\n>', ['answer']],
    ['a kind nobody knows', '> [!INFO]\n> a', ['blockquote']],
    ['signs that are words', '> \\[!NOTE]\n> a', ['blockquote']],
    ['a note in a quote', '> a\n>\n> > [!NOTE]\n> > a', ['blockquote']],
    ['a sign with no quote', '<!-- answer -->\n\na', ['source', 'paragraph']]
  ])('should be told by the signs: %s', (_, text, types) => {
    expect(names(text)).toEqual(types)
  })

  it('should be written in the signs of GitHub and Obsidian when it was changed', () => {
    const { doc } = read(
      '> [!warning]-   Not in *May*  \n> a\n> b\n\n<!--answer-->\n\n> **Why?**\n> \n> Yes.\n> * Decided: May'
    )

    expect(write(doc)).toBe(
      '> [!WARNING]- Not in *May*\n> a b\n\n<!-- answer -->\n> **Why?**\n>\n> Yes.\n>\n> - Decided: May'
    )
  })

  it('should have a line to write in while there is no answer', () => {
    const { doc } = read('<!-- answer -->\n> **a**\n>\n> - Needed by: May')

    expect(doc.firstChild!.children.map(({ type }) => type.name)).toEqual(['question', 'paragraph', 'bullet_list'])
  })
})

describe('a walkthrough', () => {
  const steps = (text: string) =>
    read(text).doc.firstChild!.children.map(({ children }) =>
      children.map((node) => `${node.type.name}: ${node.textContent}`)
    )

  it('should have a title where a step begins with one', () => {
    expect(
      steps(`<!-- walkthrough -->\n1. **A**\n\n   b\n2. **A.** b\n3. **A**\n   b\n4. **a** b\n5. c\n\n   [d](${href})`)
    ).toEqual([
      ['step_title: A', 'paragraph: b'],
      ['step_title: A.', 'paragraph: b'],
      ['step_title: A', 'paragraph: b'],
      ['step_title: ', 'paragraph: a b'],
      ['step_title: ', 'paragraph: c', 'live: ']
    ])
  })

  it('should be a numbered list with bold titles in any other program', () => {
    const { doc } = read(`<!--Walkthrough-->\n1) **A.** b\n2) **C**\n   - d\n\n   [e](${href})\n\n1. f`)
    expect(write(doc)).toBe(`<!-- walkthrough -->\n1. **A.**\n\n   b\n\n2. **C**\n\n   - d\n\n   [e](${href})\n\n1) f`)
  })

  it.each([
    ['bullets', '- a'],
    ['tasks', '1. [ ] a'],
    ['a list that begins elsewhere', '3. a'],
    ['nothing', '']
  ])('should not be made of %s', (_, list) => {
    const { doc } = read(`<!-- walkthrough -->\n${list}`)
    expect(doc.firstChild!.type.name).toBe('source')
  })
})

describe('what is written', () => {
  const p = (...content: (Node | Node[])[]) => nodes.paragraph.create(null, content.flat())
  const t = (text: string, ...names: (keyof typeof marks)[]) =>
    schema.text(
      text,
      names.map((name) => marks[name].create())
    )
  const li = (text: string, isDone: boolean | null = null) =>
    nodes.list_item.create(taskAttrs(isDone), p(text ? t(text) : []))
  const doc = (...blocks: Node[]) => nodes.doc.create(null, blocks)

  it.each([
    [
      'the house signs',
      doc(
        nodes.heading.create({ level: 2 }, t('Plan')),
        p(t('A '), t('bold', 'strong'), t(' and '), t('light', 'emphasis')),
        nodes.bullet_list.create(null, [li('one'), li('two')]),
        nodes.bullet_list.create(null, [li('open', false), li('done', true)]),
        nodes.ordered_list.create(null, [li('first'), li('second')]),
        nodes.blockquote.create(null, p(t('quote'))),
        nodes.rule.create(),
        nodes.screen_break.create(),
        nodes.code_block.create({ language: 'ts' }, t('let a;'))
      ),
      '## Plan\n\nA **bold** and *light*\n\n- one\n- two\n\n* [ ] open\n* [x] done\n\n1. first\n2. second\n\n> quote\n\n---\n\n<!-- pagebreak -->\n\n```ts\nlet a;\n```'
    ],
    ['blanks outside of the marks', doc(p(t('so '), t(' bold ', 'strong'), t('it is '))), 'so  **bold** it is'],
    [
      'names and addresses without needless signs',
      doc(p(t('read_item at https://web.invalid/a_b?c=1&d=*2 is *it*'))),
      'read_item at https://web.invalid/a_b?c=1&d=*2 is \\*it\\*'
    ],
    ['no empty blocks', doc(p(), p(t('one')), p(), p(t('two')), p()), 'one\n\ntwo'],
    ['a task without words', doc(nodes.bullet_list.create(null, [li('', false), li('', true)])), '- [ ]\n- [x]']
  ])('should have %s', (_, doc, text) => {
    expect(write(doc)).toBe(text)
  })

  it('should be read as it was meant, whatever is typed', () => {
    // A small generator, always with the same numbers, so that a failure comes again.
    let seed = 11
    const next = (below: number) => {
      seed = (seed * 48271) % 2147483647
      return seed % below
    }
    const pick = <Of>(from: readonly Of[]) => from[next(from.length)]
    const words =
      'a|b c|*|_|**|# |- |1. |[|](x)|`|~~|<b>|&amp;|\\|!|> |+ |:|é.|x_y|https://w.invalid/a_b|===|---|[ ] |(|😀|, '
        .split('|')
        .concat('|')
    const line = (): Node[] =>
      Array.from({ length: 1 + next(5) }, () => {
        const text = Array.from({ length: 1 + next(4) }, () => pick(words))
        const names = (['strong', 'emphasis', 'strike', 'code'] as const).filter(
          (name) => next(name === 'code' ? 9 : 4) === 0
        )
        return t(text.join(''), ...names)
      })
    const block = (depth: number): Node => {
      // Only at the top of a text does a new screen start.
      const kind = next(depth > 2 ? 2 : depth > 0 ? 8 : 14)
      const items = () =>
        Array.from({ length: 1 + next(3) }, () =>
          nodes.list_item.create(taskAttrs(pick([null, null, true, false])), [
            p(t('a'), line()),
            ...(next(3) === 0 ? [block(depth + 1)] : [])
          ])
        )
      if (kind === 1) {
        return nodes.heading.create({ level: 1 + next(6) }, line())
      }
      if (kind === 2) {
        return nodes.bullet_list.create(null, items())
      }
      if (kind === 3) {
        return nodes.ordered_list.create(null, items())
      }
      if (kind === 4) {
        return nodes.blockquote.create(null, [block(depth + 1), p(line())])
      }
      if (kind === 5) {
        return nodes.code_block.create(null, t('``` a\n  b\n'))
      }
      if (kind === 6) {
        return nodes.rule.create()
      }
      if (kind === 8) {
        return nodes.screen_break.create()
      }
      if (kind === 9) {
        const words = pick(['Checkout', 'a [b] *c* `d`', '<x> & 1. y', href])
        return nodes.live.create({ href, words })
      }
      const body = () => [p(line()), ...(next(2) ? [block(depth + 1)] : [])]
      if (kind === 12) {
        const width = 1 + next(3)
        const aligns = Array.from({ length: width }, () => pick([null, 'left', 'center', 'right']))
        return nodes.table.create(
          { look: pick([null, 'comparison', 'bars', 'phases']) },
          Array.from({ length: 1 + next(3) }, (_, row) =>
            nodes.table_row.create(
              null,
              aligns.map((align) => nodes.table_cell.create({ isHead: row === 0, align }, next(4) ? line() : []))
            )
          )
        )
      }
      if (kind === 13) {
        return nodes.walkthrough.create(
          null,
          Array.from({ length: 1 + next(3) }, () =>
            nodes.step.create(null, [
              nodes.step_title.create(
                null,
                [t('a'), ...line()].map((words) => words.mark(marks.strong.removeFromSet(words.marks)))
              ),
              ...Array.from({ length: next(3) }, () =>
                next(4) ? block(depth + 1) : nodes.live.create({ href, words: 'Checkout' })
              )
            ])
          )
        )
      }
      if (kind === 10) {
        return nodes.note.create({ kind: pick(['note', 'warning']), fold: pick(['', '-', '+']) }, [
          nodes.note_title.create(null, next(2) ? line() : []),
          ...(next(4) ? body() : [block(depth + 1)])
        ])
      }
      if (kind === 11) {
        return nodes.answer.create(null, [
          nodes.question.create(
            null,
            line().map((words) => words.mark(marks.strong.removeFromSet(words.marks)))
          ),
          ...body()
        ])
      }
      return p(line())
    }
    const failures: string[] = []
    for (let run = 0; run < 1000; run += 1) {
      const doc = nodes.doc.create(
        null,
        Array.from({ length: 1 + next(4) }, () => block(0))
      )
      const text = write(doc)
      const again = read(text).doc
      if (JSON.stringify(plain(again)) !== JSON.stringify(plain(doc))) {
        failures.push(`${text}\n>>> ${JSON.stringify(plain(doc))}\n<<< ${JSON.stringify(plain(again))}`)
      }
    }

    expect(failures.slice(0, 3)).toEqual([])
  })
})
