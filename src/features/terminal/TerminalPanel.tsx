import { useState } from "react";
import { Button } from "react-aria-components";
import { Banner } from "../../components/Banner";
import { IconButton } from "../../components/Button";
import { Dialog } from "../../components/Dialog";
import { Icon } from "../../components/Icon";
import { TerminalScreen } from "../../components/terminal/TerminalScreen";
import { errorWords } from "../words";
import { isTerminalBusy } from "./queries";
import styles from "./TerminalPanel.module.css";
import { type OpenTerminal, type Terminals, useTerminals } from "./terminals";

/** The terminals at the bottom of the window, each under a tab. */
export function TerminalPanel({
  terminals,
}: {
  readonly terminals: Terminals;
}) {
  const { list, currentId, error } = useTerminals(terminals);
  const [asked, setAsked] = useState<OpenTerminal>();
  const current = list.find(({ id }) => id === currentId);
  // Its shell can end while the person is asked.
  const toClose = list.find(({ id }) => id === asked?.id);
  const close = async (one: OpenTerminal) => {
    if (await isTerminalBusy(one.id)) setAsked(one);
    else terminals.close(one.id);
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
            >
              <Button
                aria-current={one.id === currentId || undefined}
                className={styles.name}
                onPress={() => terminals.select(one.id)}
              >
                {one.name}
              </Button>
              <Button
                aria-label={`Close ${one.name}`}
                className={styles.close}
                onPress={() => void close(one)}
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
