import { Button as RowButton } from "react-aria-components";
import { Banner } from "../../components/Banner";
import { IconButton } from "../../components/Button";
import { ShowAll } from "../../components/ShowAll";
import type { CommandError } from "../../ipc/types/CommandError";
import type { ItemKind } from "../../ipc/types/ItemKind";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import { errorWords, momentWords } from "../words";
import styles from "./ItemList.module.css";
import { KindIcon } from "./KindIcon";
import { kindWords } from "./kindWords";
import { latest } from "./latest";

/** The most of a kind on a home page. */
const MOST = 5;

export interface ItemListProps {
  readonly kinds: readonly ItemKind[];
  /** Nothing until they are read. */
  readonly items?: readonly ItemSummary[];
  readonly error: CommandError | null;
  readonly now: Date;
  readonly onOpen: (id: string) => void;
  /** Creates one from the head of its list. */
  readonly onCreate?: (kind: ItemKind) => void;
  /** Goes to the page with all of a kind. */
  readonly onShowAll: (kind: ItemKind) => void;
  readonly onRetry: () => void;
}

/** What a project or a workspace itself holds, on its home page: a list for each kind, with the ones that changed last. */
export function ItemList({
  kinds,
  items,
  error,
  now,
  onOpen,
  onCreate,
  onShowAll,
  onRetry,
}: ItemListProps) {
  if (error) return <Banner onRetry={onRetry}>{errorWords(error)}</Banner>;
  if (!items) return null;
  return kinds.map((kind) => {
    const { one, many } = kindWords[kind];
    const some = items.filter((item) => item.kind === kind);
    // AI apps alone make one, so there is nothing to say or to press until they did.
    const isOfApps = kind === "page";
    if (isOfApps && some.length === 0) return null;
    return (
      <section key={kind}>
        <header className={styles.header}>
          <h2 className={styles.label}>{many}</h2>
          {onCreate && !isOfApps && (
            <IconButton
              icon="plus"
              label={`New ${one}`}
              onPress={() => onCreate(kind)}
            />
          )}
        </header>
        {some.length === 0 ? (
          <p className={styles.nothing}>No {many.toLowerCase()} yet.</p>
        ) : (
          <ul aria-label={many} className={styles.list}>
            {latest(some, MOST).map(({ id, title, updatedAt }) => (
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
        {some.length > MOST && (
          <ShowAll
            count={some.length}
            of={many.toLowerCase()}
            onPress={() => onShowAll(kind)}
          />
        )}
      </section>
    );
  });
}
