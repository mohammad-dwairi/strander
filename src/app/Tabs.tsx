import { Button } from "react-aria-components";
import { Icon } from "../components/Icon";
import { MenuItem } from "../components/Menu";
import { useTabOrder } from "../components/TabOrder";
import { type Listed, ListedIcon } from "./lists";
import styles from "./Tabs.module.css";

/** The tab of an item, or of the page with all of a kind. */
export interface Tab {
  readonly id: string;
  readonly what: Listed;
  readonly title: string;
}

export interface TabsProps {
  readonly tabs: readonly Tab[];
  /** The id of the tab on screen, or nothing for the home page. */
  readonly openId?: string;
  readonly onHome: () => void;
  readonly onOpen: (id: string) => void;
  readonly onClose: (id: string) => void;
  /** Puts a tab before another one, or at the end when that is null. */
  readonly onMove: (id: string, beforeId: string | null) => void;
}

/** The home page of what is open, which stays the first, and the tabs beside it. */
export function Tabs({
  tabs,
  openId,
  onHome,
  onOpen,
  onClose,
  onMove,
}: TabsProps) {
  const order = useTabOrder({
    tabs: tabs.map(({ id, title }) => ({ id, name: title })),
    onMove,
    menuEnd: (id) => (
      <MenuItem
        icon={<Icon name="close" />}
        name="Close"
        onAction={() => onClose(id)}
      />
    ),
  });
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
      {tabs.map(({ id, what, title }) => (
        <span
          key={id}
          {...order.tab(id, styles.tab)}
          data-open={id === openId || undefined}
        >
          <Button
            aria-current={id === openId ? "page" : undefined}
            className={styles.name}
            onPress={() => onOpen(id)}
          >
            <ListedIcon what={what} />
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
      {order.over}
    </nav>
  );
}
