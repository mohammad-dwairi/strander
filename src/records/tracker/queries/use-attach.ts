import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { AttachedFiles } from "../../../ipc/types/attached-files";
import type { CommandError } from "../../../ipc/types/command-error";
import type { TrackerAt } from "../../../ipc/types/tracker-at";
import { write } from "./cache";

/**
 * Lets the person choose files and attaches them. It waits for nothing and holds nothing up, because the dialog can be open
 * for long.
 */
export function useAttach(tracker: TrackerAt, ticketId: string) {
  const cache = useQueryClient();
  return useMutation<AttachedFiles | null, CommandError>({
    mutationFn: () => call("attach_files", { tracker, ticketId }),
    onSuccess: (attached) => attached && write(cache, tracker, attached.ticket),
  });
}
