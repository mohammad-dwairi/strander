import { useMutation, useQueryClient } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { TicketDeletion } from "../../../ipc/types/ticket-deletion";
import { readAll, readAround, ticketKey } from "./cache";

/** Deletes a ticket for good. What was in it goes with it, so the tracker is read again. */
export function useDeleteTicket() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (deletion: TicketDeletion) => call("delete_ticket", deletion),
    onSuccess: (_, { tracker, id }) => {
      cache.removeQueries({ queryKey: ticketKey(tracker, id) });
      readAround(cache, tracker);
    },
    onSettled: (_, __, { tracker }) => readAll(cache, tracker),
  });
}
