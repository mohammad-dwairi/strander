import { useQueries } from '@tanstack/react-query'

import type { ChangeRef } from '@ipc/types/change-ref'
import { changeOf } from './cache'

/** The texts before and after several changes, without the ones that are not read. */
export const useChangedTexts = (changes: readonly ChangeRef[]) =>
  useQueries({
    queries: changes.map(changeOf),
    combine: (all) => all.flatMap(({ data }) => data ?? [])
  })
