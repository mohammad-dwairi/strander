import { expect, it } from 'vitest'

import { changedLines, findLines } from '@components/code'
import { placeOf, shownFile } from '../shown-file'

const FILE = `${Array.from({ length: 40 }, (_, at) => `line ${at + 1}`).join('\n')}\n`

const stop = (from: number, to: number) => ({
  state: 'there' as const,
  codebase: { workspaceId: 'acme', projectId: 'checkout', id: 'shop' },
  path: 'price.ts',
  text: FILE,
  found: findLines(FILE, FILE, { from, to }, true)
})

const near = { isWhole: false, hasOld: false }

it('should show the lines that count with a few around them, and say how many are left out', () => {
  const file = shownFile(stop(20, 22), near)
  expect(file.lines.map(({ number }) => number)).toEqual([17, 18, 19, 20, 21, 22, 23, 24, 25])
  expect(file).toMatchObject({ focus: { from: 4, to: 6 }, above: 16, below: 15 })
  expect(placeOf(file.lines, { from: 21, to: 21 })).toEqual({ from: 5, to: 5 })
  expect(placeOf(file.lines, { from: 30, to: 31 })).toBeUndefined()
})

it('should not leave out so few that saying it takes as much place', () => {
  const file = shownFile(stop(7, 35), near)
  expect(file).toMatchObject({ focus: { from: 7, to: 35 }, above: 0, below: 0 })
  expect(file.lines).toHaveLength(40)
})

it('should show all of it when the person asks', () => {
  const file = shownFile(stop(20, 22), { ...near, isWhole: true })
  expect(file).toMatchObject({ focus: { from: 20, to: 22 }, above: 0, below: 0 })
  expect(file.lines).toHaveLength(40)
})

it('should show what a pull request changed in the lines of a step, with what it took out for them', () => {
  const before = 'a\nold one\nold two\nb\n'
  const now = 'a\nnew\nb\n'
  const of = (side: 'before' | 'after', text: string, from: number, to: number) =>
    shownFile(
      {
        state: 'there',
        codebase: stop(1, 1).codebase,
        path: 'price.ts',
        text,
        found: findLines(text, text, { from, to }, true),
        change: { lines: changedLines(before, now), side, commit: 'head' }
      },
      near
    )
  expect(of('after', now, 2, 2)).toMatchObject({ focus: { from: 2, to: 4 }, above: 0, below: 0 })
  expect(of('after', now, 2, 2).lines.map(({ text }) => text)).toEqual(['a', 'old one', 'old two', 'new', 'b'])
  expect(of('after', now, 3, 3).focus).toEqual({ from: 5, to: 5 })
  expect(of('before', before, 3, 3).focus).toEqual({ from: 3, to: 3 })
})
