import { skipToken, useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import { remindersKey } from "./cache";

/** Every reminder of Personal, the oldest first, with the ones that are done. No other workspace has any. */
export function useReminders(personalId?: string) {
  return useQuery({
    queryKey: remindersKey(personalId ?? ""),
    queryFn: personalId
      ? () => call("list_reminders", { workspaceId: personalId })
      : skipToken,
  });
}
