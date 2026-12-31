import type { QueryClient } from '@tanstack/react-query'

import type { Reminder } from '@ipc/types/reminder'
import { changeAndReadAgain, noteSaved } from '@records/saving'

export const remindersKey = (workspaceId: string) => ['reminders', workspaceId]

/** Changes what is read already after a change was made. */
export const write = async (
  cache: QueryClient,
  workspaceId: string,
  change: (reminders: readonly Reminder[]) => Reminder[]
) => {
  noteSaved(cache, workspaceId)
  // Of a full list, a new one takes the place of another.
  await changeAndReadAgain<Reminder[]>(cache, remindersKey(workspaceId), (reminders) => reminders && change(reminders))
}
