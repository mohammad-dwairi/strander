import { Button } from "react-aria-components";
import {
  KindMark,
  StateWord,
  useLinkedTickets,
} from "../../../records/tracker";
import details from "../../items/details/details.module.css";
import styles from "./linked-tickets.module.css";

export interface LinkedTicketsProps {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly itemId: string;
  readonly onOpen: (trackerId: string, ticketId: string) => void;
}

/** The items of trackers that link to a plan, a document or a canvas, and how far each is. */
export function LinkedTickets({ onOpen, ...of }: LinkedTicketsProps) {
  const { data } = useLinkedTickets(of.workspaceId, of.projectId, of.itemId);
  if (!data || data.length === 0) return null;
  return (
    <section>
      <h3 className={details.label}>Items that link here</h3>
      <ul aria-label="Items that link here" className={details.list}>
        {data.map(({ trackerId, trackerKey, column, ticket }) => (
          <li key={ticket.id}>
            <Button
              className={styles.row}
              onPress={() => onOpen(trackerId, ticket.id)}
            >
              <KindMark kind={ticket.kind} />
              <span className={styles.words}>
                <span className={styles.title}>{ticket.title}</span>
                <span className={styles.note}>
                  {trackerKey}-{ticket.number}
                  {ticket.kind !== "epic" && (
                    <>
                      {" · "}
                      <StateWord {...column} />
                    </>
                  )}
                </span>
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
