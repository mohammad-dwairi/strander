import { useState } from "react";
import { Banner } from "../components/Banner";
import type { CodeFiles } from "../features/code/codeFiles";
import type { Writings } from "../features/items/writings";
import type { TicketWritings } from "../features/trackers/ticketWritings";
import { errorWords } from "../features/words";
import { WorkspaceChoice } from "../features/workspaces/WorkspaceChoice";
import {
  FirstWorkspace,
  NewWorkspace,
} from "../features/workspaces/WorkspaceForm";
import type { CommandError } from "../ipc/types/CommandError";
import type { Workspace } from "../ipc/types/Workspace";
import styles from "./Frame.module.css";
import { lastWorkspace } from "./lastWorkspace";
import { StatusBar } from "./StatusBar";
import { TitleBar } from "./TitleBar";
import { useNow } from "./useNow";

export interface EntryProps {
  /** Nothing until they are read. */
  readonly workspaces?: readonly Workspace[];
  readonly error: CommandError | null;
  readonly writings: Writings;
  readonly codeFiles: CodeFiles;
  readonly ticketWritings: TicketWritings;
  readonly onOpen: (id: string) => void;
  readonly onRetry: () => void;
}

/** What Strander starts with: the choice of a workspace, or the first one to create. */
export function Entry({
  workspaces,
  error,
  writings,
  codeFiles,
  ticketWritings,
  onOpen,
  onRetry,
}: EntryProps) {
  const [lastId] = useState(lastWorkspace);
  const [isCreating, setCreating] = useState(false);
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
            {workspaces?.length === 0 && (
              <FirstWorkspace onCreated={({ id }) => onOpen(id)} />
            )}
            {workspaces && workspaces.length > 0 && (
              <WorkspaceChoice
                workspaces={workspaces}
                lastId={lastId}
                onOpen={onOpen}
                onCreate={() => setCreating(true)}
              />
            )}
          </div>
        </main>
      </div>
      <StatusBar
        writings={writings}
        codeFiles={codeFiles}
        ticketWritings={ticketWritings}
        now={now}
      />
      {isCreating && (
        <NewWorkspace
          onCreated={({ id }) => onOpen(id)}
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  );
}
