import { describe, expect, it } from 'vitest'

import { fileIcon, folderIcon, iconAddress } from '../file-icons'
import {
  changesTabId,
  codeTabAt,
  codeTabId,
  codeTitle,
  commitTabId,
  foldersTo,
  outermost,
  worktreeTabId
} from '../places'

describe('the places of code', () => {
  it('should find a file by the id of its tab, and none for another tab', () => {
    const place = { codebaseId: '0193', path: 'src/a b/c:d.ts' }

    expect(codeTabAt(codeTabId(place))).toEqual({ ...place, isChanges: false })
    expect(codeTabAt(changesTabId(place))).toEqual({
      ...place,
      isChanges: true
    })
    const worktree = { id: '0123456789abcdef', name: '100%: of an agent' }
    expect(codeTabAt(worktreeTabId(place, worktree))).toEqual({
      ...place,
      isChanges: false,
      worktree
    })
    expect(codeTabAt(commitTabId(place, '4f1c2ab'))).toEqual({
      ...place,
      isChanges: false,
      commit: '4f1c2ab'
    })
    expect(codeTabAt('0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb1')).toBeUndefined()
    expect(codeTabAt('all-document')).toBeUndefined()
    expect(codeTabAt()).toBeUndefined()
  })

  it('should name the folders that lead to a file', () => {
    expect(foldersTo('src/shop/A.java')).toEqual(['src', 'src/shop'])
    expect(foldersTo('README.md')).toEqual([])
  })

  it('should tell two open files of one name by their folder', () => {
    const open = ['index.ts', 'a/index.ts', 'b/index.ts', 'a/other.ts']

    expect(open.map((path) => codeTitle(path, open))).toEqual(['index.ts', 'index.ts (a)', 'index.ts (b)', 'other.ts'])
  })

  it('should leave out what is in a folder that is there too', () => {
    const paths = ['src/a.ts', 'src/shop/b.ts', 'src/shop', 'src/shopping', 'src/shop/tax/c.ts']

    expect(outermost(paths)).toEqual(['src/a.ts', 'src/shop', 'src/shopping'])
  })
})

describe('the icon of a file', () => {
  it.each([
    ['Checkout.java', 'java'],
    ['package.json', 'nodejs'],
    ['App.test.tsx', 'test-jsx'],
    ['notes.unheard', 'file'],
    ['constructor', 'file'],
    ['a.toString', 'file']
  ])('should be that of %s', (name, icon) => {
    expect(fileIcon(name)).toBe(icon)
  })

  it('should tell an open folder from a closed one', () => {
    expect(folderIcon('src', false)).toBe('folder-src')
    expect(folderIcon('src', true)).toBe('folder-src-open')
    expect(folderIcon('hasOwnProperty', false)).toBe('folder')
    expect(folderIcon('cursor', true)).toBe('folder-cursor-open')
    expect(folderIcon('cursor', true, true)).toBe('folder-cursor-open_light')
    expect(fileIcon('a.toml', true)).toBe('toml_light')
    expect(fileIcon('a.rs', true)).toBe(fileIcon('a.rs'))
    expect(iconAddress('folder-src')).toMatch(/folder-src\.svg$/)
  })
})
