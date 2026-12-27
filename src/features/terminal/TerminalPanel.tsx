import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { Button } from "react-aria-components";
import { Banner } from "../../components/Banner";
import { IconButton } from "../../components/Button";
import { Dialog } from "../../components/Dialog";
import { Icon } from "../../components/Icon";
import { ContextMenu, MenuItem, MenuLine } from "../../components/Menu";
import { TerminalScreen } from "../../components/terminal/TerminalScreen";
import { errorWords } from "../words";
import { isTerminalBusy } from "./queries";
import { RenameTerminal } from "./RenameTerminal";
import styles from "./TerminalPanel.module.css";
import { type OpenTerminal, type Terminals, useTerminals } from "./terminals";

/** The menu of a tab that is open. */
interface TabMenu {
  readonly id: string;
  readonly at: { readonly x: number; readonly y: number };
}

/** The terminals at the bottom of the window, each under a tab. */
export function TerminalPanel({
  terminals,
}: {
  readonly terminals: Terminals;
}) {
  const { list, currentId, error } = useTerminals(terminals);
  const [asked, setAsked] = useState<OpenTerminal>();
  const [menu, setMenu] = useState<TabMenu>();
  const [renamedId, setRenamedId] = useState<string>();
  const current = list.find(({ id }) => id === currentId);
  // Its shell can end while the person is asked.
  const toClose = list.find(({ id }) => id === asked?.id);
  const renamed = list.find(({ id }) => id === renamedId);
  const ofMenu = list.find(({ id }) => id === menu?.id);
  const close = async (one: OpenTerminal) => {
    if (await isTerminalBusy(one.id)) setAsked(one);
    else terminals.close(one.id);
  };
  /** What had the focus before a menu or a dialog of a tab. */
  const before = useRef<Element | null>(null);
  const isAsking = Boolean(ofMenu ?? renamed ?? toClose);
  const wasAsking = useRef(false);
  const currentScreen = current?.screen;
  // At once, before React Aria would do it a moment later: what is typed in between would be lost. Not in a layout effect,
  // when a dialog still keeps the rest of the window from the focus.
  useEffect(() => {
    const isOver = wasAsking.current && !isAsking;
    wasAsking.current = isAsking;
    if (!isOver || document.activeElement !== document.body) return;
    const { current: element } = before;
    if (element instanceof HTMLElement && element.isConnected) element.focus();
    else currentScreen?.focus();
  }, [isAsking, currentScreen]);
  const onTabKey = (event: KeyboardEvent, id: string) => {
    const { key, shiftKey } = event;
    before.current = document.activeElement;
    if (key === "F6" && shiftKey) setRenamedId(id);
    else if (key === "ContextMenu" || (key === "F10" && shiftKey)) {
      const { left, bottom } = event.currentTarget.getBoundingClientRect();
      setMenu({ id, at: { x: left, y: bottom } });
    } else return;
    event.preventDefault();
  };
  return (
    <section
      aria-label="Terminal"
      className={styles.panel}
      onKeyDown={(event) => {
        const { metaKey, ctrlKey, altKey, shiftKey, key } = event;
        if (key !== "t" || !metaKey || ctrlKey || altKey || shiftKey) return;
        event.preventDefault();
        terminals.open();
      }}
    >
      <header className={styles.header}>
        <h2 className={styles.title}>Terminal</h2>
        <div role="group" aria-label="Terminals" className={styles.tabs}>
          {list.map((one) => (
            <span
              key={one.id}
              className={styles.tab}
              data-open={one.id === currentId || undefined}
              data-menu={one.id === ofMenu?.id || undefined}
              onKeyDown={(event) => onTabKey(event, one.id)}
              onContextMenu={(event) => {
                event.preventDefault();
                before.current = document.activeElement;
                setMenu({
                  id: one.id,
                  at: { x: event.clientX, y: event.clientY },
                });
              }}
              // The focus stays in the terminal when the right button is pressed.
              onMouseDown={(event) => {
                if (event.button === 2) event.preventDefault();
              }}
              // On a Mac, a press with the Control key asks for the menu, and opens nothing.
              onPointerDownCapture={(event) => {
                if (event.ctrlKey) event.stopPropagation();
              }}
            >
              <Button
                aria-current={one.id === currentId || undefined}
                className={styles.name}
                onPress={() => terminals.select(one.id)}
              >
                <span className={styles.words}>{one.name}</span>
              </Button>
              <Button
                aria-label={`Close ${one.name}`}
                className={styles.close}
                onPress={() => {
                  before.current = document.activeElement;
                  void close(one);
                }}
              >
                <Icon name="close" />
              </Button>
            </span>
          ))}
          <IconButton
            icon="plus"
            label="New terminal"
            shortcut="⌘T"
            onPress={terminals.open}
          />
        </div>
        <IconButton
          icon="minus"
          label="Hide terminal"
          shortcut="⌥F12"
          onPress={terminals.hide}
        />
      </header>
      {error && (
        <div className={styles.problem}>
          <Banner onRetry={terminals.open}>{errorWords(error)}</Banner>
        </div>
      )}
      {current && <TerminalScreen key={current.id} screen={current.screen} />}
      {menu && ofMenu && (
        <ContextMenu
          label={`Actions for ${ofMenu.name}`}
          at={menu.at}
          onClose={() => setMenu(undefined)}
        >
          <MenuItem
            icon={<Icon name="pencil" />}
            name="Rename…"
            shortcut="⇧F6"
            onAction={() => setRenamedId(ofMenu.id)}
          />
          <MenuLine />
          <MenuItem
            icon={<Icon name="close" />}
            name="Close"
            onAction={() => void close(ofMenu)}
          />
        </ContextMenu>
      )}
      {renamed && (
        <RenameTerminal
          name={renamed.name}
          onRename={(name) => {
            terminals.rename(renamed.id, name);
            setRenamedId(undefined);
          }}
          onClose={() => setRenamedId(undefined)}
        />
      )}
      {toClose && (
        <Dialog
          title={`Close “${toClose.name}”?`}
          action="Close terminal"
          kind="danger"
          isPending={false}
          onSubmit={() => {
            setAsked(undefined);
            terminals.close(toClose.id);
          }}
          onClose={() => setAsked(undefined)}
        >
          <p>A program still runs in it, and ends with it.</p>
        </Dialog>
      )}
    </section>
  );
}
