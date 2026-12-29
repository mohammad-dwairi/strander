import { useEffect, useMemo } from 'react'

import type { Blamed, BlamedLine } from '@components/code'
import type { Blame } from '@ipc/types/blame'
import type { CodebaseOfProject } from '@ipc/types/codebase-of-project'
import type { OpenFile } from '@records/codebase'
import { shortHash, useBlame } from '@records/git'
import { exactMoment, shortDay } from '@records/words'

/** The commit of each line, in the words that stand beside it. */
const blamedLines = ({ commits, parts }: Blame): Blamed => {
  const words = commits.map(({ id, author, authoredAt, subject }) => ({
    commit: id,
    author,
    date: authoredAt ? shortDay(authoredAt) : '',
    details: [subject, `${shortHash(id)}, ${author}${authoredAt ? `, ${exactMoment(authoredAt)}` : ''}`].join('\n')
  }))
  const lines: BlamedLine[] = []
  for (const { commit, from, count } of parts) {
    for (let line = from; line < from + count; line++) {
      lines[line - 1] = words[commit]!
    }
  }
  return lines
}

/** Puts who wrote each line beside it once the person turned that on, for a file that the last commit has. */
export const useBlamed = (
  codebase: CodebaseOfProject,
  path: string,
  file?: OpenFile,
  head?: string | null,
  before?: string | null
) => {
  const isShown = file?.hasBlame === true && before != null
  const blame = useBlame(codebase, path, isShown ? head : undefined)
  const blamed = useMemo(() => blame.data && blamedLines(blame.data), [blame.data])
  const editor = file?.editor
  useEffect(
    // The room for it is there at once.
    () => editor?.blame(isShown ? (blamed ?? []) : undefined),
    [editor, isShown, blamed]
  )
  return blame
}
