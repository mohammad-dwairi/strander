import { useState } from "react";
import { Button as AriaButton } from "react-aria-components";
import { Banner } from "../../components/Banner";
import { Button } from "../../components/Button";
import { FindMenu } from "../../components/FindMenu";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { TrackerAt } from "../../ipc/types/TrackerAt";
import { errorWords } from "../words";
import styles from "./LinkedPullRequests.module.css";
import { KindMark, StateWord } from "./Marks";
import {
  useLinkPullRequest,
  useTicketsOfPullRequest,
  useWork,
} from "./queries";

export interface TicketsOfPullRequestProps {
  readonly codebase: CodebaseOfProject;
  readonly number: number;
  /** All trackers of the project. */
  readonly trackers: readonly TrackerAt[];
  readonly onOpen: (trackerId: string, ticketId: string) => void;
}

const NONE: readonly TrackerAt[] = [];

/** The items of trackers that a pull request is linked to, and the way to link one more. */
export function TicketsOfPullRequest({
  codebase,
  number,
  trackers,
  onOpen,
}: TicketsOfPullRequestProps) {
  const { data } = useTicketsOfPullRequest(codebase, number);
  const { link, unlink } = useLinkPullRequest(codebase);
  const [isFinding, setFinding] = useState(false);
  // Only who looks for an item needs all of them.
  const { works, error } = useWork(isFinding ? trackers : NONE);
  if (!data || (trackers.length === 0 && data.length === 0)) return null;

  const linked = new Set(data.map(({ ticket }) => ticket.id));
  const all = [...works.values()].flatMap((work) =>
    work.tickets
      .filter(({ id }) => !linked.has(id))
      .map((ticket) => ({
        id: ticket.id,
        name: `${work.keyOf(ticket)} ${ticket.title}`,
        icon: <KindMark kind={ticket.kind} />,
        trackerId: work.tracker.id,
        isDone: work.isDone(ticket),
      })),
  );
  const rows = [
    ...all.filter(({ isDone }) => !isDone),
    ...all.filter(({ isDone }) => isDone),
  ];
  const failed = link.error ?? unlink.error ?? error;
  return (
    <section aria-label="Items of trackers">
      {data.length > 0 && (
        <ul className={styles.list}>
          {data.map(({ trackerId, trackerKey, column, ticket }) => {
            const key = `${trackerKey}-${ticket.number}`;
            const of = ticket.pullRequests.find(
              (one) => one.codebaseId === codebase.id && one.number === number,
            );
            return (
              <li key={ticket.id} className={styles.row}>
                <AriaButton
                  className={styles.item}
                  onPress={() => onOpen(trackerId, ticket.id)}
                >
                  <KindMark kind={ticket.kind} />
                  <span className={styles.key}>{key}</span>
                  <span className={styles.title}>{ticket.title}</span>
                  {ticket.kind !== "epic" && <StateWord {...column} />}
                </AriaButton>
                <Button
                  kind="quiet"
                  aria-label={`Unlink ${key}`}
                  isDisabled={unlink.isPending}
                  onPress={() =>
                    of &&
                    unlink.mutate({
                      trackerId,
                      ticketId: ticket.id,
                      id: of.id,
                    })
                  }
                >
                  Unlink
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {trackers.length > 0 && (
        <FindMenu
          label="Link an item of a tracker"
          placement="bottom start"
          trigger={
            <Button kind="quiet" isDisabled={link.isPending}>
              Link an item of a tracker…
            </Button>
          }
          rows={rows}
          onOpenChange={setFinding}
          onPick={(ticketId) => {
            const picked = rows.find(({ id }) => id === ticketId);
            if (picked)
              link.mutate({ trackerId: picked.trackerId, ticketId, number });
          }}
        />
      )}
      {data.length === 0 && (
        <p className={styles.note}>
          Its board then shows how far this pull request is. For that, Strander
          asks GitHub about it while the tracker is on screen too.
        </p>
      )}
      {failed && <Banner>{errorWords(failed)}</Banner>}
    </section>
  );
}
