import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { NewReminder } from "../../../ipc/types/new-reminder";
import { write } from "./cache";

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
