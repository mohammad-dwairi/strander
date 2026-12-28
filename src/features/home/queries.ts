import {
  type QueryClient,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { call } from "../../ipc/commands";
import type { NewReminder } from "../../ipc/types/NewReminder";
import type { Reminder } from "../../ipc/types/Reminder";
import type { ReminderChange } from "../../ipc/types/ReminderChange";
import type { ReminderDeletion } from "../../ipc/types/ReminderDeletion";
import { noteSaved, recentKey } from "../lastSaved";

/** The most items that Activity shows. */
const MOST = 100;

/** The items of the workspace that were changed last, wherever they are in it, the last one first. */
export function useRecentItems(workspaceId: string) {
  return useQuery({
    queryKey: recentKey(workspaceId),
    queryFn: () => call("list_recent_items", { workspaceId, most: MOST }),
  });
}

const remindersKey = (workspaceId: string) => ["reminders", workspaceId];

/** Every reminder of Personal, the oldest first, with the ones that are done. No other workspace has any. */
export function useReminders(personalId?: string) {
  return useQuery({
    queryKey: remindersKey(personalId ?? ""),
    queryFn: personalId
      ? () => call("list_reminders", { workspaceId: personalId })
      : skipToken,
  });
}

/** Changes what is read already after a change was made. A read under way can be older than it. */
async function write(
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

/** Creates a reminder. The caller keeps the id for another try, so that one intent makes one reminder. */
export function useCreateReminder() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (reminder: NewReminder) => call("create_reminder", reminder),
    onSuccess: (created, { workspaceId }) =>
      write(cache, workspaceId, (reminders) => [
        ...reminders.filter(({ id }) => id !== created.id),
        created,
      ]),
  });
}

/** Changes a reminder. After a refusal all are read again, so another try is on what is there now. */
export function useChangeReminder() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (change: ReminderChange) => call("change_reminder", change),
    onSuccess: (changed, { workspaceId }) =>
      write(cache, workspaceId, (reminders) =>
        reminders.map((other) => (other.id === changed.id ? changed : other)),
      ),
    onError: (_, { workspaceId }) =>
      cache.invalidateQueries({ queryKey: remindersKey(workspaceId) }),
  });
}

/** Deletes a reminder for good. */
export function useDeleteReminder() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (deletion: ReminderDeletion) =>
      call("delete_reminder", deletion),
    onSuccess: (_, { workspaceId, id }) =>
      write(cache, workspaceId, (reminders) =>
        reminders.filter((other) => other.id !== id),
      ),
    onError: (_, { workspaceId }) =>
      cache.invalidateQueries({ queryKey: remindersKey(workspaceId) }),
  });
}
