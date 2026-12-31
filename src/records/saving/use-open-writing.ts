import { useSyncExternalStore } from 'react'

interface OpenWritings<Writing> {
  readonly subscribe: (listener: () => void) => () => void
  readonly all: () => ReadonlyMap<string, Writing>
}

/** What is being written of one record, if it is. A view of it is not drawn again for what is typed in others. */
export const useOpenWriting = <Writing>(writings: OpenWritings<Writing>, id: string) =>
  useSyncExternalStore(writings.subscribe, () => writings.all().get(id))
