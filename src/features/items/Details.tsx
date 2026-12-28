import type { ReactNode } from "react";
import { Button } from "react-aria-components";
import { Banner } from "../../components/Banner";
import { IconButton } from "../../components/Button";
import { Icon } from "../../components/Icon";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import type { Part } from "../../ipc/types/Part";
import { errorWords } from "../words";
import styles from "./Details.module.css";
import { KindIcon } from "./KindIcon";
import { kindWords, sectionWords } from "./kindWords";
import { LinkPicker } from "./LinkPicker";
import { useChangeLink, useItem } from "./queries";

export interface DetailsProps {
  readonly workspaceId: string;
  /** Nothing for the workspace itself. */
  readonly projectId: string | null;
  readonly item: ItemSummary;
  readonly items: readonly ItemSummary[];
  readonly onOpen: (id: string) => void;
  readonly onHide: () => void;
  /** What else is known of it, which is no item itself. */
  readonly children?: ReactNode;
}

/** What is known of the open item: whether it has each section of its format, and what it is linked to. */
export function Details({
  workspaceId,
  projectId,
  item,
  items,
  onOpen,
  onHide,
  children,
}: DetailsProps) {
  const place = { workspaceId, projectId, id: item.id };
  const whole = useItem(place);
  const link = useChangeLink();
  const linked = items.filter(({ id }) => item.linked.includes(id));
  // A scratch goes as easily as it came, so nothing is linked to one.
  const others = items.filter(
    ({ id, kind }) =>
      id !== item.id && kind !== "scratch" && !item.linked.includes(id),
  );
  const change = (otherId: string, isLinked: boolean) =>
    link.mutate({ ...place, otherId, isLinked });
  return (
    <section aria-label="Details" className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Details</h2>
        <IconButton icon="minus" label="Hide details" onPress={onHide} />
      </header>
      <div className={styles.content}>
        {/* A page of HTML has no format for the person to fill in. */}
        {item.kind !== "page" && (
          <section>
            <h3 className={styles.label}>{kindWords[item.kind].format}</h3>
            <ul className={styles.list}>
              {whole.data?.format.map((part) => (
                <FormatRow key={part.section} {...part} />
              ))}
            </ul>
          </section>
        )}
        <section>
          <h3 className={styles.label}>Linked here</h3>
          {linked.length > 0 && (
            <ul aria-label="Linked here" className={styles.list}>
              {linked.map(({ id, kind, title }) => (
                <li key={id} className={styles.link}>
                  <Button className={styles.row} onPress={() => onOpen(id)}>
                    <KindIcon kind={kind} />
                    <span className={styles.name}>{title}</span>
                  </Button>
                  <Button
                    aria-label={`Remove the link to ${title}`}
                    className={styles.remove}
                    onPress={() => change(id, false)}
                  >
                    <Icon name="close" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {others.length > 0 && (
            <LinkPicker
              label="Link another item"
              items={others}
              onPick={(id) => change(id, true)}
            />
          )}
          {linked.length + others.length === 0 && (
            <p className={styles.nothing}>
              There is nothing else here to link to yet.
            </p>
          )}
          {link.error && <Banner>{errorWords(link.error)}</Banner>}
        </section>
        {children}
      </div>
    </section>
  );
}

function FormatRow({ section, state }: Part) {
  return (
    <li data-state={state} className={styles.row}>
      <Icon name={state === "written" ? "check" : "minus"} />
      <span className={styles.name}>{sectionWords[section]}</span>
      {state !== "written" && (
        <span className={styles.state}>
          {state === "empty" ? "Empty" : "Unfinished"}
        </span>
      )}
    </li>
  );
}
