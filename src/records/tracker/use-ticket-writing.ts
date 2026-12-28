import { useEffect, useRef, useSyncExternalStore } from "react";
import type { TrackerAt } from "../../ipc/types/tracker-at";
import { useTicket } from "./queries";
import type { TicketWritings } from "./ticket-writings";

/** Opens a ticket to write in, for as long as the view is there. */
export function useTicketWriting(
  tracker: TrackerAt,
  id: string,
  writings: TicketWritings,
) {
  const { data: ticket, error, refetch } = useTicket(tracker, id);
  const writing = useSyncExternalStore(writings.subscribe, writings.all).get(
    id,
  );
  const isOpen = useRef(false);
  useEffect(() => {
    // Once it was dropped, it is deleted, and only its view is still here.
    if (!ticket || (isOpen.current && !writings.all().has(id))) return;
    isOpen.current = true;
    writings.open(tracker, ticket);
  }, [ticket, tracker, id, writings]);
  useEffect(() => {
    const leave = writings.show(id);
    return () => {
      leave();
      isOpen.current = false;
      writings.end(id);
    };
  }, [id, writings]);
  return {
    ticket,
    writing,
    /** Why it could not be read, or saved. */
    failure: writing ? writing.error : error,
    onRetry: () => void (writing ? writings.retry(id) : refetch()),
  };
}
