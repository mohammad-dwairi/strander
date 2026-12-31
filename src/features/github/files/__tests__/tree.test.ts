import { describe, expect, it } from 'vitest'

import type { FileOfPullRequest } from '@ipc/types/file-of-pull-request'
import { filesIn, foldersIn, treeOf, type TreeRow } from '../tree'

const file = (path: string): FileOfPullRequest => ({
  path,
  pathBefore: null,
  kind: 'modified',
  additions: 1,
  deletions: 0,
  hunks: []
})

const titles = (rows: readonly TreeRow[]): unknown[] =>
  rows.map(({ title, file, rows }) => (file ? title : { [title]: titles(rows) }))

describe('the folders of changed files', () => {
  const rows = treeOf(
    ['README.md', 'src/app/a10.ts', 'src/app/a2.ts', 'src/app.ts', 'crates/core/src/lib.rs', 'src/app/x/y/z.ts'].map(
      file
    )
  )

  it('should put each file in its folder, folders first, and folders with one folder alone in one row', () => {
    expect(titles(rows)).toEqual([
      { 'crates/core/src': ['lib.rs'] },
      { src: [{ app: [{ 'x/y': ['z.ts'] }, 'a2.ts', 'a10.ts'] }, 'app.ts'] },
      'README.md'
    ])
  })

  it('should name every folder by its whole way, and give the files in the order of the rows', () => {
    expect(foldersIn(rows)).toEqual(['crates/core/src/', 'src/', 'src/app/', 'src/app/x/y/'])
    expect(filesIn(rows).map(({ path }) => path)).toEqual([
      'crates/core/src/lib.rs',
      'src/app/x/y/z.ts',
      'src/app/a2.ts',
      'src/app/a10.ts',
      'src/app.ts',
      'README.md'
    ])
    expect(treeOf([])).toEqual([])
  })
})
