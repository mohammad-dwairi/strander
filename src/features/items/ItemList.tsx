import { Button as RowButton } from "react-aria-components";
import { Banner } from "../../components/Banner";
import { Button } from "../../components/Button";
import type { CommandError } from "../../ipc/types/CommandError";
import type { ItemKind } from "../../ipc/types/ItemKind";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import { errorWords, momentWords } from "../words";
import styles from "./ItemList.module.css";
import { KindIcon } from "./KindIcon";
import { kinds, kindWords } from "./kindWords";

export interface ItemListProps {
  /** Nothing until they are read. */
  readonly items?: readonly ItemSummary[];
  readonly error: CommandError | null;
  readonly now: Date;
  readonly onOpen: (id: string) => void;
  readonly onCreate: (kind: ItemKind) => void;
  readonly onRetry: () => void;
}

/** What a project holds, on its home page: a list for each kind. */
export function ItemList({
  items,
  error,
  now,
  onOpen,
  onCreate,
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
          <Button icon="plus" onPress={() => onCreate(kind)}>
            {`New ${one}`}
          </Button>
        </header>
        {some.length === 0 ? (
          <p className={styles.nothing}>No {many.toLowerCase()} yet.</p>
        ) : (
          <ul aria-label={many} className={styles.list}>
            {some.map(({ id, title, updatedAt }) => (
              <li key={id}>
                <RowButton className={styles.row} onPress={() => onOpen(id)}>
                  <KindIcon kind={kind} />
                  <span className={styles.title}>{title}</span>
                  <span className={styles.when}>
                    {momentWords(updatedAt, now)}
                  </span>
                </RowButton>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  });
}
