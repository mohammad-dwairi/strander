// @vitest-environment node
import { globSync, readFileSync } from 'node:fs'
import { load } from 'js-yaml'
import { describe, expect, it } from 'vitest'

const root = readFileSync('AGENTS.md', 'utf8')
const areas = globSync('.claude/rules/*.md').map((path) => path.replaceAll('\\', '/'))

/** The files that a rule is about, as Claude Code reads them. */
const pathsOf = (area: string) => {
  const [, head = ''] = readFileSync(area, 'utf8').split('---\n')
  return (load(head) as { paths: string[] }).paths
}

describe('AGENTS.md', () => {
  // Every session of an agent pays for it, and a longer one is followed less.
  it('should stay short', () => {
    expect(root.split('\n').length).toBeLessThanOrEqual(200)
    expect(root.length).toBeLessThanOrEqual(14_000)
  })

  it('should name the file of each area, and none that is not there', () => {
    const named = [...root.matchAll(/^\| `([\w-]+\.md)` \|/gm)].map(([, name]) => `.claude/rules/${name}`)

    expect(named.toSorted()).toEqual(areas.toSorted())
  })
})

describe('the rules of an area', () => {
  it.each(areas)('should be short in %s', (area) => {
    expect(readFileSync(area, 'utf8').length).toBeLessThanOrEqual(14_000)
  })

  it.each(areas)('should be about files that are there in %s', (area) => {
    expect(pathsOf(area).filter((path) => globSync(path).length === 0)).toEqual([])
  })
})
