import { describe, expect, it } from 'vitest'

import { codeTabAt } from '@records/codebase'
import { canMoveInto, entryAt, folderTabAt, folderTabId, movedEntry, treePathOf } from '../places'

describe('the places in linked folders', () => {
  it('should find an entry again by its way in the tree and by its tab', () => {
    for (const entry of [
      { folderId: 'a', path: '' },
      { folderId: 'a', path: 'Plan.pdf' },
      { folderId: 'a', path: '2027/x:y/Plan.pdf' }
    ]) {
      expect(entryAt(treePathOf(entry))).toEqual(entry)
      expect(folderTabAt(folderTabId(entry))).toEqual(entry)
      expect(codeTabAt(folderTabId(entry))).toBeUndefined()
    }
    expect(folderTabAt('code:a/Plan.pdf')).toBeUndefined()
    expect(folderTabAt()).toBeUndefined()
  })

  it('should follow what moved, with all that is in it, and leave the rest', () => {
    const move = { from: { folderId: 'a', path: '2027' }, to: { folderId: 'b', path: 'old/2027' } }
    const moved = (folderId: string, path: string) => treePathOf(movedEntry({ folderId, path }, move))

    expect(moved('a', '2027')).toBe('b/old/2027')
    expect(moved('a', '2027/Plan.pdf')).toBe('b/old/2027/Plan.pdf')
    expect(moved('a', '2027.txt')).toBe('a/2027.txt')
    expect(moved('b', '2027')).toBe('b/2027')
  })

  it('should let nothing go into itself, nor to where it is', () => {
    const can = (paths: string[], into: string) => canMoveInto(paths.map(entryAt), entryAt(into))

    expect(can(['a/2027'], 'a/2027')).toBe(false)
    expect(can(['a/2027'], 'a/2027/old')).toBe(false)
    expect(can(['a/2027', 'a/Plan.pdf'], 'a')).toBe(false)
    expect(can(['a/2027/Plan.pdf', 'a/Plan.pdf'], 'a')).toBe(true)
    expect(can(['a/2027'], 'b')).toBe(true)
    expect(can(['a/2027'], 'b/2027')).toBe(true)
  })
})
