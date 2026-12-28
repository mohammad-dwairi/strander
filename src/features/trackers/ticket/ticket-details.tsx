import { IconButton } from "../../../components/controls";
import { TicketProperties, type TicketPropertiesProps } from "./properties";
import styles from "./ticket-views.module.css";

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
