import { Button } from "react-aria-components";
import { IconButton } from "../../components/Button";
import { MoreMenu } from "../../components/Menu";
import { KindMark } from "./Marks";
import { useTicketTask } from "./queries";
import { TicketBody, type TicketBodyProps } from "./TicketBody";
import { TicketActions } from "./TicketMenu";
import {
  TicketProperties,
  type TicketPropertiesProps,
} from "./TicketProperties";
import styles from "./TicketViews.module.css";

type OfTicket = Omit<TicketBodyProps, "children" | "isBeside">;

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

export interface TicketPageProps extends OfTicket {
  readonly onOpenTracker: () => void;
  readonly onDelete: () => void;
}

/** A ticket as a page of its own. Its properties are in the details beside it. */
export function TicketPage({
  onOpenTracker,
  onDelete,
  ...of
}: TicketPageProps) {
  const { work, summary, tracker, onOpen } = of;
  const task = useTicketTask(tracker);
  const whole =
    summary.kind === "subtask" ? work.ticket(summary.parentId) : undefined;
  return (
    <article className={styles.page}>
      <div className={styles.path}>
        <KindMark kind={summary.kind} />
        <span className="selectable">{work.keyOf(summary)}</span>
        {whole ? "of" : "in"}
        <Button
          className={styles.up}
          onPress={() => (whole ? onOpen(whole.id) : onOpenTracker())}
        >
          {whole
            ? `${work.keyOf(whole)} ${whole.title}`
            : work.tracker.details.name}
        </Button>
        <span className={styles.more}>
          <MoreMenu>
            {TicketActions({
              work,
              ticket: summary,
              onArrange: (properties) =>
                task.mutate({ id: summary.id, do: "arrange", properties }),
              onDelete,
            })}
          </MoreMenu>
        </span>
      </div>
      <TicketBody {...of} />
    </article>
  );
}

/** What is known of the ticket that has the page. */
export function TicketDetails({
  onHide,
  ...of
}: TicketPropertiesProps & { readonly onHide: () => void }) {
  return (
    <section aria-label="Details" className={styles.details}>
      <header className={styles.header}>
        <h2 className={styles.key}>Details</h2>
        <IconButton icon="minus" label="Hide details" onPress={onHide} />
      </header>
      <div className={styles.content}>
        <TicketProperties {...of} />
      </div>
    </section>
  );
}
