import type { ReactNode } from "react";
import { Button } from "react-aria-components";
import { Icon } from "../components/Icon";
import { MenuItem, MenuLine } from "../components/Menu";
import { type TabOrderProps, useTabOrder } from "../components/TabOrder";
import styles from "./Tabs.module.css";

/** The tab of an item, of a file with code, of the page with all of a kind, of a tracker or of one of its tickets. */
export interface Tab {
  readonly id: string;
  readonly icon: ReactNode;
  readonly title: string;
  /** What it belongs to, such as the codebase of a file, where the name alone does not say it. */
  readonly of?: string;
  readonly isDocument?: boolean;
  /** What was done to the file since the last commit, which colours its name. */
  readonly change?: string;
}

/** A name with more letters than this is still known when its end is cut off. */
const LONG = 10;
/** The same with what it belongs to, which needs room too. */
const LONG_WITH_OF = 18;

const nameOf = ({ title, of }: Tab) => (of ? `${title} · ${of}` : title);

export interface TabsProps {
  readonly tabs: readonly Tab[];
  /** The id of the tab on screen, or nothing for the home page. */
  readonly openId?: string;
  /** Names the row, which can be one of two. */
  readonly label: string;
  /** Whether the person is in the other one of two sides. */
  readonly isIdle: boolean;
  /** Whether the page has two sides. */
  readonly isSplit: boolean;
  /** Goes to the home page, whose tab only the first side has. */
  readonly onHome?: () => void;
  readonly onOpen: (id: string) => void;
  readonly onClose: (id: string) => void;
  /** Opens what a tab shows in another window too. */
  readonly onOpenWindow: (id: string) => void;
  /** Puts a tab before another one, or at the end when that is null. */
  readonly onMove: (id: string, beforeId: string | null) => void;
  /** Goes to a document and presents it. */
  readonly onPresent: (id: string) => void;
  /** Shows a tab on the other side too, which is there from then on. */
  readonly onOpenBeside: (id: string) => void;
  /** Moves a tab to the other side. Nothing where this one would have nothing left. */
  readonly onMoveAcross?: (id: string) => void;
  /** Makes one side of the two. */
  readonly onCloseSplit: () => void;
  readonly dropAt: TabOrderProps["dropAt"];
}

/** The home page of what is open, which stays the first, and the tabs beside it. */
export function Tabs({
  tabs,
  openId,
  label,
  isIdle,
  isSplit,
  onHome,
  onOpen,
  onClose,
  onOpenWindow,
  onMove,
  onPresent,
  onOpenBeside,
  onMoveAcross,
  onCloseSplit,
  dropAt,
}: TabsProps) {
  const order = useTabOrder({
    tabs: tabs.map((tab) => ({ id: tab.id, name: nameOf(tab) })),
    onMove,
    dropAt,
    menuStart: (id) =>
      tabs.some((tab) => tab.id === id && tab.isDocument) && (
        <>
          <MenuItem
            icon={<Icon name="present" />}
            name="Present"
            keysOf={id === openId ? "present" : undefined}
            onAction={() => onPresent(id)}
          />
          <MenuLine />
        </>
      ),
    menuEnd: (id) => (
      <>
        <MenuItem
          icon={<Icon name="split" />}
          name={isSplit ? "Open on the other side too" : "Split right"}
          keysOf={id === openId ? "splitTab" : undefined}
          onAction={() => onOpenBeside(id)}
        />
        <MenuItem
          icon={<Icon name="switch" />}
          name={isSplit ? "Move to the other side" : "Split and move right"}
          keysOf={id === openId ? "moveTab" : undefined}
          isDisabled={!onMoveAcross}
          onAction={() => onMoveAcross?.(id)}
        />
        {isSplit && (
          <MenuItem
            icon={<Icon name="document" />}
            name="Close the split"
            keysOf="closeSplit"
            onAction={onCloseSplit}
          />
        )}
        <MenuLine />
        <MenuItem
          icon={<Icon name="open" />}
          name="Open in new window"
          keysOf={id === openId ? "openWindow" : undefined}
          onAction={() => onOpenWindow(id)}
        />
        <MenuItem
          icon={<Icon name="close" />}
          name="Close"
          keysOf={id === openId ? "closeTab" : undefined}
          onAction={() => onClose(id)}
        />
      </>
    ),
  });
  return (
    <nav
      aria-label={label}
      data-split={isSplit || undefined}
      data-idle={isIdle || undefined}
      className={styles.tabs}
    >
      {onHome && (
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
      )}
      {tabs.map((tab) => {
        const { id, icon, title, of, change } = tab;
        return (
          <span
            key={id}
            {...order.tab(id, styles.tab)}
            data-open={id === openId || undefined}
            data-long={
              nameOf(tab).length > (of ? LONG_WITH_OF : LONG) || undefined
            }
            data-of={of && true}
          >
            <Button
              aria-current={id === openId ? "page" : undefined}
              className={styles.name}
              onPress={() => onOpen(id)}
            >
              {icon}
              <span className={styles.title} data-change={change}>
                {title}
              </span>
              {of && <span className={styles.of}> · {of}</span>}
            </Button>
            <Button
              aria-label={`Close ${nameOf(tab)}`}
              className={styles.close}
              onPress={() => onClose(id)}
            >
              <Icon name="close" />
            </Button>
          </span>
        );
      })}
      {order.over}
    </nav>
  );
}
