import type { QueryClient } from "@tanstack/react-query";
import type { Reminder } from "../../../ipc/types/reminder";
import { noteSaved } from "../../saving";

export const remindersKey = (workspaceId: string) => ["reminders", workspaceId];

/** Changes what is read already after a change was made. A read under way can be older than it. */
export async function write(
  cache: QueryClient,
  workspaceId: string,
  change: (reminders: readonly Reminder[]) => Reminder[],
) {
  const queryKey = remindersKey(workspaceId);
  noteSaved(cache, workspaceId);
  await cache.cancelQueries({ queryKey });
  cache.setQueryData<Reminder[]>(queryKey, (reminders) =>
    reminders ? change(reminders) : undefined,
  );
  // Of a full list, a new one takes the place of another.
  await cache.invalidateQueries({ queryKey });
}
