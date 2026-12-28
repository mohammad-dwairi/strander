import { useQuery } from "@tanstack/react-query";
import { call } from "../../../ipc/commands";
import type { TrackerAt } from "../../../ipc/types/tracker-at";
import { ticketKey } from "./cache";

/** One ticket, whole. */
export function useTicket(tracker: TrackerAt, id: string) {
  return useQuery({
    queryKey: ticketKey(tracker, id),
    queryFn: () => call("read_ticket", { tracker, id }),
  });
}
