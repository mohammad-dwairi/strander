import { useState } from 'react'

import type { GitChange } from '@ipc/types/git-change'
import type { Group } from './groups'

/** The rows that are selected, and the files that they stand for. */
export const useChosenRows = (changes: readonly GitChange[], shown: readonly Group[]) => {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  /** The files that a row stands for: itself, or all of a group. */
  const filesOf = (key: string) =>
    shown.find(({ id }) => id === key)?.changes ?? changes.filter(({ path }) => path === key)
  const chosen = [...new Set([...selected].flatMap(filesOf))]
  return {
    selected,
    setSelected,
    filesOf,
    chosen,
    toRollBack: chosen.filter(({ kind }) => kind !== 'untracked' && kind !== 'conflicted'),
    toShow: chosen.length === 1 ? chosen[0] : undefined
  }
}

export type ChosenRows = ReturnType<typeof useChosenRows>
