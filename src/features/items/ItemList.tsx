import { useState } from "react";
import { Button as RowButton } from "react-aria-components";
import { Banner } from "../../components/Banner";
import { Button } from "../../components/Button";
import type { CommandError } from "../../ipc/types/CommandError";
import type { ItemKind } from "../../ipc/types/ItemKind";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import { errorWords, momentWords } from "../words";
import styles from "./ItemList.module.css";
import { KindIcon } from "./KindIcon";
import { kindWords } from "./kindWords";

export interface ItemListProps {
  readonly kinds: readonly ItemKind[];
  /** Nothing until they are read. */
  readonly items?: readonly ItemSummary[];
  readonly error: CommandError | null;
  readonly now: Date;
  readonly onOpen: (id: string) => void;
  /** Creates one from the head of its list. */
  readonly onCreate?: (kind: ItemKind) => void;
  /** Shows the ones that changed last, and the others when the person asks. Without it, all are there. */
  readonly isShort?: boolean;
  readonly onRetry: () => void;
}

/** What a project or a workspace itself holds, on its home page: a list for each kind. */
export function ItemList({
  kinds,
  items,
  error,
  now,
  onOpen,
  onCreate,
  isShort,
  onRetry,
}: ItemListProps) {
  if (error) return <Banner onRetry={onRetry}>{errorWords(error)}</Banner>;
  if (!items) return null;
  return kinds.map((kind) => {
    const { one, many } = kindWords[kind];
    const some = items.filter((item) => item.kind === kind);
    return (
      <section key={kind}>
        <header className={styles.header}>
          <h2 className={styles.label}>{many}</h2>
          {onCreate && (
            <Button icon="plus" onPress={() => onCreate(kind)}>
              {`New ${one}`}
            </Button>
          )}
        </header>
        {some.length === 0 ? (
          <p className={styles.nothing}>No {many.toLowerCase()} yet.</p>
        ) : (
          <Rows
            label={many}
            items={some}
            isShort={isShort}
            now={now}
            onOpen={onOpen}
          />
        )}
      </section>
    );
  });
}

const SHORT = 5;

function Rows({
  label,
  items,
  isShort = false,
  now,
  onOpen,
}: Pick<ItemListProps, "isShort" | "now" | "onOpen"> & {
  readonly label: string;
  readonly items: readonly ItemSummary[];
}) {
  const [isWhole, setWhole] = useState(false);
  const latest = isShort
    ? items.toSorted(
        (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
      )
    : items;
  const shown = isShort && !isWhole ? latest.slice(0, SHORT) : latest;
  return (
    <>
      <ul aria-label={label} className={styles.list}>
        {shown.map(({ id, kind, title, updatedAt }) => (
          <li key={id}>
            <RowButton className={styles.row} onPress={() => onOpen(id)}>
              <KindIcon kind={kind} />
              <span className={styles.title}>{title}</span>
              <span className={styles.when}>{momentWords(updatedAt, now)}</span>
            </RowButton>
          </li>
        ))}
      </ul>
      {shown.length < items.length && (
        <RowButton
          aria-label={`Show all ${items.length} ${label.toLowerCase()}`}
          className={styles.all}
          onPress={() => setWhole(true)}
        >
          Show all {items.length}
        </RowButton>
      )}
    </>
  );
}
