import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { ReminderChange } from "../../../ipc/types/reminder-change";
import { remindersKey, write } from "./cache";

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
