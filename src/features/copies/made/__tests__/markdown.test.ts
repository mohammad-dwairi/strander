import { expect, it } from 'vitest'

import { readTree } from '@components/markdown/tree/tree'
import { markdownCopy } from '../markdown'

const own = 'strander://item/0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f'

const copyOf = (text: string) => markdownCopy('Raft', text, readTree(text, ''), () => undefined, '1 May 2027')

it('should leave the blank lines of code as they are, and none for a part that stays here', () => {
  const code = '```py\na = 1\n\n\n\nb = 2\n```'
  expect(copyOf(`${code}\n\n[The plan](${own})\n\nThe end.`)).toBe(`# Raft\n\n${code}\n\nThe end.\n`)
})

it('should have no address of Strander, also when a link has it from another line', () => {
  const text = [`Read [the plan][p] and [the site][s].`, `> [P]:\n> ${own} "Plan"`, '[s]: https://raft.github.io'].join(
    '\n\n'
  )
  expect(copyOf(text)).toBe('# Raft\n\nRead the plan and [the site][s].\n\n> \n\n[s]: https://raft.github.io\n')
})
