import { Button } from "react-aria-components";
import { Icon } from "../components/Icon";
import { KindIcon } from "../features/items/KindIcon";
import type { ItemSummary } from "../ipc/types/ItemSummary";
import styles from "./Tabs.module.css";

export interface TabsProps {
  readonly items: readonly ItemSummary[];
  /** The id of the item on screen, or nothing for the home page. */
  readonly openId?: string;
  readonly onHome: () => void;
  readonly onOpen: (id: string) => void;
  readonly onClose: (id: string) => void;
}

/** The home page of what is open, and the items beside it. */
export function Tabs({ items, openId, onHome, onOpen, onClose }: TabsProps) {
  return (
    <nav aria-label="Tabs" className={styles.tabs}>
      <span className={styles.tab} data-open={!openId || undefined}>
        <Button
          aria-current={openId ? undefined : "page"}
          className={styles.name}
          onPress={onHome}
        >
          <Icon name="home" />
          Home
        </Button>
      </span>
      {items.map(({ id, kind, title }) => (
        <span
          key={id}
          className={styles.tab}
          data-open={id === openId || undefined}
        >
          <Button
            aria-current={id === openId ? "page" : undefined}
            className={styles.name}
            onPress={() => onOpen(id)}
          >
            <KindIcon kind={kind} />
            <span className={styles.title}>{title}</span>
          </Button>
          <Button
            aria-label={`Close ${title}`}
            className={styles.close}
            onPress={() => onClose(id)}
          >
            <Icon name="close" />
          </Button>
        </span>
      ))}
    </nav>
  );
}
