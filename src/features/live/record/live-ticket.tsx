import type { ReactNode } from "react";
import { StateWord, useWork } from "../../../records/tracker";
import { Part } from "../part";
import type { OfTracker } from "./live-record";

export function LiveTicket({
  tracker,
  id,
  fact,
  ...part
}: OfTracker & { readonly id: string; readonly icon: ReactNode }) {
  const work = useWork([tracker]).works.get(tracker.id);
  const ticket = work?.ticket(id);
  const isTold = ticket && ticket.kind !== "epic";
  return (
    <Part
      {...part}
      knot="kind-tracker"
      fact={
        <>
          {fact}
          {isTold && <StateWord {...work!.columnOf(ticket)} />}
        </>
      }
    />
  );
}
