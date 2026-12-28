import { Banner } from "../components/Banner";
import type { CodeFiles } from "../features/code/codeFiles";
import type { Writings } from "../features/items/writings";
import type { TicketWritings } from "../features/trackers/ticketWritings";
import { errorWords } from "../features/words";
import type { CommandError } from "../ipc/types/CommandError";
import styles from "./Frame.module.css";
import { StatusBar } from "./StatusBar";
import { TitleBar } from "./TitleBar";
import { useNow } from "./useNow";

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
