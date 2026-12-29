// @vitest-environment node
import { globSync, readFileSync, realpathSync } from 'node:fs'
import { basename } from 'node:path'
import { load } from 'js-yaml'
import { describe, expect, it } from 'vitest'

const root = readFileSync('AGENTS.md', 'utf8')
const namesIn = (folder: string) => globSync(`${folder}/*.md`).map((path) => basename(path))
const areas = namesIn('docs/rules')

/** The files that the rules of an area are about, as Claude Code reads them. */
const pathsOf = (area: string) => {
  const [, head = ''] = readFileSync(`docs/rules/${area}`, 'utf8').split('---\n')
  return (load(head) as { paths: string[] }).paths
}

describe('AGENTS.md', () => {
  // Every session of an agent pays for it, and a longer one is followed less.
  it('should stay short', () => {
    expect(root.split('\n').length).toBeLessThanOrEqual(200)
    expect(root.length).toBeLessThanOrEqual(14_000)
  })

  it('should name the file of each area, and none that is not there', () => {
    const named = [...root.matchAll(/^\| `([\w-]+\.md)` \|/gm)].map(([, name]) => name)

    expect(named.toSorted()).toEqual(areas.toSorted())
  })
})

describe('the rules of an area', () => {
  // An import in the place of a link would load every area at the start of every session.
  it('should each have a link for Claude Code', () => {
    expect(namesIn('.claude/rules').toSorted()).toEqual(areas.toSorted())
    for (const area of areas) {
      expect(realpathSync(`.claude/rules/${area}`)).toBe(realpathSync(`docs/rules/${area}`))
    }
  })

  it.each(areas)('should be short in %s', (area) => {
    expect(readFileSync(`docs/rules/${area}`, 'utf8').length).toBeLessThanOrEqual(14_000)
  })

  it.each(areas)('should be about files that are there in %s', (area) => {
    expect(pathsOf(area).filter((path) => globSync(path).length === 0)).toEqual([])
  })
})
