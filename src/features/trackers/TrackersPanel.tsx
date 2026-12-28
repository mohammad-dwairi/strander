import { useState } from "react";
import { Button } from "react-aria-components";
import { Banner } from "../../components/Banner";
import { Button as TextButton, IconButton } from "../../components/Button";
import { Buttons } from "../../components/Buttons";
import { Icon } from "../../components/Icon";
import { ContextMenu, MenuItem } from "../../components/Menu";
import type { CommandError } from "../../ipc/types/CommandError";
import type { TrackerSummary } from "../../ipc/types/TrackerSummary";
import { errorWords } from "../words";
import { EpicDot, TrackerIcon } from "./Marks";
import styles from "./TrackersPanel.module.css";
import type { Work } from "./work";

export interface TrackersPanelProps {
  /** Nothing until they are read. */
  readonly trackers?: readonly TrackerSummary[];
  readonly error: CommandError | null;
  readonly onRetry: () => void;
  /** The tracker on screen, or the one of the ticket on screen. */
  readonly work?: Work;
  /** The ticket that has the page. */
  readonly openTicketId?: string;
  readonly openTrackerId?: string;
  readonly onOpen: (trackerId: string, ticketId?: string) => void;
  /** Opens a tracker in another window too. */
  readonly onOpenWindow: (trackerId: string) => void;
  readonly onNew: () => void;
  readonly onNewEpic: () => void;
  readonly onHide: () => void;
}

/** What a tracker is, in a line under its name. */
export const trackerNote = ({ tracker, open }: TrackerSummary) =>
  `${tracker.details.usesSprints ? "Scrum" : "Simple"} · ${open} open`;

/** The trackers of the open project, and the epics of the one on screen. */
export function TrackersPanel({
  trackers,
  error,
  onRetry,
  work,
  openTicketId,
  openTrackerId,
  onOpen,
  onOpenWindow,
  onNew,
  onNewEpic,
  onHide,
}: TrackersPanelProps) {
  /** The tracker whose menu is open, and where. */
  const [menu, setMenu] = useState<{
    readonly id: string;
    readonly at: { readonly x: number; readonly y: number };
  }>();
  const ofMenu = trackers?.find(({ tracker }) => tracker.id === menu?.id);
  return (
    <section aria-label="Trackers" className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Trackers</h2>
        <IconButton icon="plus" label="New tracker" onPress={onNew} />
        <IconButton icon="minus" label="Hide trackers" onPress={onHide} />
      </header>
      <div className={styles.content}>
        {error && <Banner onRetry={onRetry}>{errorWords(error)}</Banner>}
        {trackers?.length === 0 && (
          <div className={styles.none}>
            <p>
              A tracker has the work of this project on a board: what is to do,
              what is under way and what is done.
            </p>
            <Buttons>
              <TextButton icon="plus" onPress={onNew}>
                New tracker
              </TextButton>
            </Buttons>
          </div>
        )}
        <ul aria-label="Trackers" className={styles.list}>
          {trackers?.map((summary) => {
            const { id, details } = summary.tracker;
            return (
              <li
                key={id}
                onContextMenu={(event) => {
                  event.preventDefault();
                  setMenu({ id, at: { x: event.clientX, y: event.clientY } });
                }}
                onKeyDown={(event) => {
                  const { key, shiftKey } = event;
                  if (key !== "ContextMenu" && !(key === "F10" && shiftKey))
                    return;
                  event.preventDefault();
                  const { left, bottom } =
                    event.currentTarget.getBoundingClientRect();
                  setMenu({ id, at: { x: left, y: bottom } });
                }}
              >
                <Button
                  className={styles.tracker}
                  aria-current={
                    id === openTrackerId && !openTicketId ? "page" : undefined
                  }
                  data-open={id === openTrackerId || undefined}
                  onPress={() => onOpen(id)}
                >
                  <TrackerIcon />
                  <span className={styles.words}>
                    <span className={styles.name}>{details.name}</span>
                    <span className={styles.note}>{trackerNote(summary)}</span>
                  </span>
                </Button>
              </li>
            );
          })}
        </ul>
        {menu && ofMenu && (
          <ContextMenu
            label={`Actions for ${ofMenu.tracker.details.name}`}
            at={menu.at}
            onClose={() => setMenu(undefined)}
          >
            <MenuItem
              icon={<Icon name="open" />}
              name="Open in new window"
              onAction={() => onOpenWindow(menu.id)}
            />
          </ContextMenu>
        )}
        {work && (
          <section aria-label="Epics">
            <header className={styles.epics}>
              <h3 className={styles.label}>
                Epics in {work.tracker.details.name}
              </h3>
              <IconButton icon="plus" label="New epic" onPress={onNewEpic} />
            </header>
            {work.epics.length === 0 && (
              <p className={styles.nothing}>
                None yet. An epic holds items that work toward one thing.
              </p>
            )}
            <ul className={styles.list}>
              {work.epics.map((epic) => {
                const parts = work.partsOf(epic);
                const done = parts.filter(work.isDone).length;
                return (
                  <li key={epic.id}>
                    <Button
                      className={styles.epic}
                      aria-current={
                        epic.id === openTicketId ? "page" : undefined
                      }
                      data-open={epic.id === openTicketId || undefined}
                      onPress={() => onOpen(work.tracker.id, epic.id)}
                    >
                      <EpicDot colour={epic.colour} />
                      <span className={styles.name}>{epic.title}</span>
                      <span
                        className={styles.note}
                        aria-label={`${done} of ${parts.length} done`}
                      >
                        {done}/{parts.length}
                      </span>
                    </Button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </section>
  );
}
