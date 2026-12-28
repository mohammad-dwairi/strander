import { IconButton, MoreMenu } from "../../../components/controls";
import { KindMark, useTicketTask } from "../../../records/tracker";
import { TicketActions } from "../ticket-menu";
import { TicketBody } from "./body";
import type { OfTicket } from "./of-ticket";
import { TicketProperties, type TicketPropertiesProps } from "./properties";
import styles from "./ticket-views.module.css";

export interface TicketBesideProps
  extends OfTicket, Omit<TicketPropertiesProps, "onOpen"> {
  readonly onOpenTab: () => void;
  readonly onDelete: () => void;
  readonly onClose: () => void;
}

/** A ticket in a panel beside the board, so that both are in sight. */
export function TicketBeside({
  items,
  onOpenItem,
  pulls,
  onOpenTab,
  onDelete,
  onClose,
  ...of
}: TicketBesideProps) {
  const { work, summary, tracker, now, onOpen } = of;
  const key = work.keyOf(summary);
  const task = useTicketTask(tracker);
  return (
    <section aria-label={key} className={styles.beside}>
      <header className={styles.header}>
        <KindMark kind={summary.kind} />
        <h2 className={`selectable ${styles.key}`}>{key}</h2>
        <IconButton icon="open" label="Open in a tab" onPress={onOpenTab} />
        <MoreMenu>
          {TicketActions({
            work,
            ticket: summary,
            onArrange: (properties) =>
              task.mutate({ id: summary.id, do: "arrange", properties }),
            onDelete,
          })}
        </MoreMenu>
        <IconButton icon="close" label="Close" onPress={onClose} />
      </header>
      <div className={styles.content}>
        <TicketBody key={summary.id} {...of} isBeside>
          <div className={styles.properties}>
            <TicketProperties
              {...{
                tracker,
                work,
                summary,
                now,
                items,
                onOpen,
                onOpenItem,
                pulls,
              }}
            />
          </div>
        </TicketBody>
      </div>
    </section>
  );
}
