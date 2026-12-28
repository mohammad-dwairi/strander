import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { call } from "../../../ipc/commands";
import { createTicketWritings } from "../ticket-writings";
import { write } from "./cache";

/** What is being written in tickets, which its views come and go without. */
export function useCreateTicketWritings() {
  const cache = useQueryClient();
  const [writings] = useState(() =>
    createTicketWritings({
      read: (tracker, id) => call("read_ticket", { tracker, id }),
      save: async (change) => {
        const ticket = await call("change_ticket", change);
        await write(cache, change.tracker, ticket);
        return ticket;
      },
    }),
  );
  return writings;
}
