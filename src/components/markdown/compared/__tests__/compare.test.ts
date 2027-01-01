import type { ElementContent } from 'hast'
import { describe, expect, it } from 'vitest'

import { readTree } from '../../tree'
import { compareTrees } from '../compare'
import { markOf, without } from '../marks'

/** What was compared, with [+what was added] and [-what was removed], a line for each block. */
const say = (node: ElementContent): string => {
  if (node.type !== 'element') {
    return node.type === 'text' ? node.value : ''
  }
  const words = node.children.map(say).join('')
  const mark = markOf(node)
  return mark ? `[${mark === 'added' ? '+' : '-'}${words}]` : words
}

const compare = (before: string, after: string) => compareTrees(readTree(before, ''), readTree(after, ''))

const said = (before: string, after: string) => {
  const { blocks, changes } = compare(before, after)
  return {
    changes,
    text: blocks.map(({ nodes }) =>
      nodes
        .map(say)
        .join('')
        .replace(/\s*\n\s*/g, '|')
    )
  }
}

const changedIn = (before: string, after: string) => compare(before, after).blocks.map(({ isChanged }) => isChanged)

describe('compareTrees', () => {
  it('should mark the words that were added and removed, and nothing beside them', () => {
    expect(said('# One\n\nWaiting for the price.', '# One\n\nWaiting 2.1 seconds for the **new** price.')).toEqual({
      changes: 1,
      text: ['One', 'Waiting [+2.1 seconds ]for the[+ ][+new] price.']
    })
  })

  it('should find the blocks that stayed between those that came and went', () => {
    const before = 'The bank stays.\n\nA queue sends the mail.\n\nNobody waits.'
    const after = 'Something entirely new.\n\nThe bank stays.\n\nNobody waits.\n\nMore of that.\n\nAnd more.'
    expect(said(before, after)).toEqual({
      changes: 3,
      text: [
        '[+Something entirely new.]',
        'The bank stays.',
        '[-A queue sends the mail.]',
        'Nobody waits.',
        '[+More of that.]',
        '[+And more.]'
      ]
    })
    expect(changedIn(before, after)).toEqual([true, false, true, false, true, true])
  })

  it('should compare a list step by step and a table cell by cell', () => {
    expect(said('- Ask once\n- Test it', '- Ask once\n- Mail the receipts\n- Test it')).toEqual({
      changes: 1,
      text: ['Ask once[+Mail the receipts]Test it']
    })
    const table = (ms: string) => `| Step | ms |\n| --- | --- |\n| Connect | ${ms} |`
    expect(said(table('180'), table('12'))).toEqual({
      changes: 1,
      text: ['|Step|ms|Connect[-180][+12]']
    })
  })

  it('should show both when more than the words changed', () => {
    expect(said('- [ ] Ask', '- [x] Ask')).toEqual({ changes: 1, text: [' [-Ask] [+Ask]'] })
    expect(said('See [it](https://a.example).', 'See [it](https://b.example).').changes).toBe(1)
    const code = (line: string) => `\`\`\`js\n${line}\n\`\`\``
    expect(said(code('a()'), code('b()'))).toEqual({ changes: 1, text: ['[-a()|]', '[+b()|]'] })
  })

  it('should find nothing in the same text and all in one that was empty', () => {
    expect(said('One.\n\nTwo.', 'One.\n\nTwo.')).toEqual({ changes: 0, text: ['One.', 'Two.'] })
    expect(said('', 'One.\n\nTwo.')).toEqual({ changes: 1, text: ['[+One.]', '[+Two.]'] })
    expect(said('One.', '')).toEqual({ changes: 1, text: ['[-One.]'] })
  })
})

it('should give back each of the two texts without the words of the other', () => {
  const before = 'Most is **waiting** for it.\n\n- One\n- Two'
  const after = 'Most is waiting for it now.\n\n- One\n- Two\n- Three'
  const { blocks } = compare(before, after)
  const side = (mark: 'added' | 'removed') =>
    blocks.map(({ nodes }) =>
      nodes
        .flatMap((node) => without(node, mark))
        .map((node) => say(node).replace(/\[[+-]([^\]]*)\]/g, '$1'))
        .join('')
    )
  expect(side('added').join(' ')).not.toMatch(/now|Three/)
  expect(side('removed').join(' ')).toMatch(/now.*Three/)
})
