import { Banner } from "../../components/controls";
import type { CommandError } from "../../ipc/types/command-error";
import type { CodeFiles } from "../../records/codebase";
import type { Writings } from "../../records/item";
import type { TicketWritings } from "../../records/tracker";
import { errorWords } from "../../records/words";
import styles from "../frame/frame.module.css";
import { StatusBar } from "../status-bar";
import { TitleBar } from "../title-bar";
import { useNow } from "../watching";

export interface EntryProps {
  /** Why the workspaces cannot be read. */
  readonly error: CommandError | null;
  readonly writings: Writings;
  readonly codeFiles: CodeFiles;
  readonly ticketWritings: TicketWritings;
  readonly onRetry: () => void;
}

/** The window until the workspaces are read, or for as long as they cannot be. There is always one: Personal. */
export function Entry({ error, onRetry, ...typed }: EntryProps) {
  const now = useNow();
  return (
    <div className={styles.window}>
      <TitleBar />
      <div className={styles.middle} data-alone>
        <main className={styles.panel}>
          <div className={styles.content}>
            {error && (
              <div className={styles.failure}>
                <Banner onRetry={onRetry}>{errorWords(error)}</Banner>
              </div>
            )}
          </div>
        </main>
      </div>
      <StatusBar {...typed} now={now} />
    </div>
  );
}
