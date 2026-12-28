import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { ReminderDeletion } from "../../../ipc/types/reminder-deletion";
import { remindersKey, write } from "./cache";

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
