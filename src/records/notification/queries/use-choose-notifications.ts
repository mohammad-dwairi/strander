import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { NoticeChoices } from "../../../ipc/types/notice-choices";
import { notificationsKey } from "./cache";

/** Changes what the person is notified of. */
export function useChooseNotifications() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (choices: NoticeChoices) =>
      call("choose_notifications", choices),
    onSuccess: async (state) => {
      await cache.cancelQueries({ queryKey: notificationsKey });
      cache.setQueryData(notificationsKey, state);
    },
  });
}
