import { Fragment } from "react";
import type { CodeFiles } from "../features/code/codeFiles";
import { UnsavedFiles } from "../features/code/FilePage";
import { Unsaved } from "../features/items/ItemActions";
import type { Writings } from "../features/items/writings";
import { useLastSaved } from "../features/lastSaved";
import type { TicketWritings } from "../features/trackers/ticketWritings";
import { UnsavedTickets } from "../features/trackers/UnsavedTickets";
import { useSavedBefore } from "../features/workspaces/queries";
import { momentWords } from "../features/words";
import type { ItemSummary } from "../ipc/types/ItemSummary";
import type { Project } from "../ipc/types/Project";
import type { Workspace } from "../ipc/types/Workspace";
import styles from "./StatusBar.module.css";

export interface StatusBarProps {
  readonly workspace?: Workspace;
  readonly projects?: readonly Project[];
  readonly project?: Project;
  /** Every item that is read, of the open project and of the workspace itself. */
  readonly items?: readonly ItemSummary[];
  /** The item on screen, or nothing for a home page. */
  readonly item?: ItemSummary;
  /** The names of the folders that it is in, the outermost first. */
  readonly within?: readonly string[];
  /** What the page on screen has all of, such as "Documents". */
  readonly list?: string;
  /** The way to a file with code, from its codebase to its name, or to a ticket, from its tracker to its key. */
  readonly way?: readonly string[];
  readonly writings: Writings;
  readonly codeFiles: CodeFiles;
  readonly ticketWritings: TicketWritings;
  readonly now: Date;
}

/** Where the window is, and when something in the workspace was last saved. */
export function StatusBar({
  workspace,
  projects = [],
  project,
  items = [],
  item,
  within = [],
  list,
  way,
  writings,
  codeFiles,
  ticketWritings,
  now,
}: StatusBarProps) {
  const lastSaved = useLastSaved(workspace?.id);
  const savedBefore = useSavedBefore(workspace?.id);
  const saved = [workspace, ...projects, ...items]
    .filter((record) => record !== undefined)
    .map(({ updatedAt }) => updatedAt)
    .concat(lastSaved ?? [], savedBefore ?? [])
    .map((moment) => Date.parse(moment));
  const path = workspace
    ? [
        project?.details.name ?? "Home",
        ...(item ? [...within, item.title] : (way ?? (list ? [list] : []))),
      ]
    : [];
  return (
    <footer className={styles.bar}>
      <span className={styles.path}>
        {path.map((step, place) => (
          <Fragment key={place}>
            {place > 0 && <span aria-hidden>›</span>}
            <span className={styles.step}>{step}</span>
          </Fragment>
        ))}
      </span>
      <Unsaved writings={writings} />
      <UnsavedFiles files={codeFiles} />
      <UnsavedTickets writings={ticketWritings} />
      {saved.length > 0 && (
        <span className={styles.saved}>
          Saved {momentWords(new Date(Math.max(...saved)).toISOString(), now)}
        </span>
      )}
    </footer>
  );
}
