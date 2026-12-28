import { type ReactNode, use } from "react";
import { Button } from "react-aria-components";
import { Icon } from "../../components/Icon";
import { Menu, MenuItem } from "../../components/Menu";
import { FileLinksContext } from "../../components/markdown/fileLinks";
import { LiveContext } from "../../components/markdown/live";
import type { FoundRecord } from "../../ipc/types/FoundRecord";
import type { TrackerAt } from "../../ipc/types/TrackerAt";
import { ItemContent } from "../canvas/ItemContent";
import type { Writings } from "../items/writings";
import { KindIcon } from "../items/KindIcon";
import { Mark } from "../Mark";
import { useProjects } from "../projects/queries";
import { KindMark, StateWord, TrackerIcon } from "../trackers/Marks";
import { useWork } from "../trackers/queries";
import type { Work } from "../trackers/work";
import { errorWords } from "../words";
import styles from "./Live.module.css";
import { Controls, Nothing, Part, type PartProps } from "./Part";
import { useLookedUp } from "./queries";
import {
  partsOfTracker,
  restWords,
  type TrackerView,
  viewIn,
  viewName,
  viewsOf,
  withView,
} from "./trackerParts";

export interface LiveRecordProps {
  readonly workspaceId: string;
  /** The project of the document, or null for one of the workspace itself. */
  readonly projectId: string | null;
  readonly id: string;
  /** The whole address of the link, which can say what of it is shown. */
  readonly href: string;
  /** What the link says, which is what the record was called once. */
  readonly words: string;
  readonly writings: Writings;
  readonly onOpen: (record: FoundRecord) => void;
}

/** A record in a document as it is now: its name, which opens it, and under that the most of it that helps a reader. */
export function LiveRecord({
  workspaceId,
  projectId,
  id,
  href,
  words,
  writings,
  onOpen,
}: LiveRecordProps) {
  const { data: record, error } = useLookedUp({ workspaceId, id });
  const projects = useProjects(workspaceId);
  if (error) return <Nothing words={words}>{errorWords(error)}</Nothing>;
  if (record === undefined) return <div aria-busy className={styles.waiting} />;
  if (record === null)
    return (
      <Nothing words={words}>This is not in the workspace any more.</Nothing>
    );
  const { what, title } = record;
  const at = {
    ...record,
    workspaceId,
    onOpen: () => onOpen(record),
    // Where it is says something only when that is somewhere else.
    fact:
      what.type !== "project" && record.projectId !== projectId
        ? record.projectId
          ? projects.data?.find((one) => one.id === record.projectId)?.details
              .name
          : "Personal"
        : undefined,
  };
  switch (what.type) {
    case "project": {
      const project = projects.data?.find((one) => one.id === id);
      return (
        <Part
          {...at}
          knot={`mark-${project?.colour ?? "workspace"}`}
          icon={
            <Mark
              name={project?.details.name ?? title}
              colour={project?.colour}
              size="small"
            />
          }
        >
          {project?.details.description && (
            <p className={styles.words}>{project.details.description}</p>
          )}
        </Part>
      );
    }
    case "tracker":
      return (
        <LiveTracker
          {...at}
          href={href}
          tracker={{ workspaceId, projectId: record.projectId!, id }}
        />
      );
    case "ticket":
      return (
        <LiveTicket
          {...at}
          tracker={{
            workspaceId,
            projectId: record.projectId!,
            id: what.trackerId,
          }}
          name={what.name}
          icon={<KindMark kind={what.kind} />}
        />
      );
    case "item":
      return (
        <Part
          {...at}
          knot={`kind-${what.kind}`}
          icon={<KindIcon kind={what.kind} />}
        >
          <div data-kind={what.kind} className={styles.item}>
            {/* What it shows can lead back to this document, and its files can be those of another project. */}
            <LiveContext value={undefined}>
              <FileLinksContext value={undefined}>
                <ItemContent
                  place={{ workspaceId, projectId: record.projectId, id }}
                  writings={writings}
                  hasWords
                />
              </FileLinksContext>
            </LiveContext>
          </div>
        </Part>
      );
  }
}

type OfTracker = Omit<PartProps, "icon" | "knot" | "children"> & {
  readonly tracker: TrackerAt;
};

function LiveTicket({
  tracker,
  id,
  fact,
  ...part
}: OfTracker & { readonly id: string; readonly icon: ReactNode }) {
  const work = useWork([tracker]).works.get(tracker.id);
  const ticket = work?.ticket(id);
  const isTold = ticket && ticket.kind !== "epic";
  return (
    <Part
      {...part}
      knot="kind-tracker"
      fact={
        <>
          {fact}
          {isTold && <StateWord {...work!.columnOf(ticket)} />}
        </>
      }
    />
  );
}

function LiveTracker({
  tracker,
  href,
  fact,
  ...part
}: OfTracker & { readonly href: string }) {
  const view = viewIn(href);
  const onChange = use(Controls)?.onChange;
  const { works, error } = useWork([tracker]);
  const work = works.get(tracker.id);
  const parts = work && partsOfTracker(work, view);
  return (
    <Part
      {...part}
      knot="kind-tracker"
      icon={<TrackerIcon />}
      fact={
        <>
          {fact}
          {parts?.sprint && <span>Sprint {parts.sprint.number}</span>}
          {work && onChange ? (
            <Menu
              label="What it shows"
              trigger={
                <Button
                  aria-label={`What it shows: ${viewName(view)}`}
                  data-quiet={!view || undefined}
                  className={styles.view}
                >
                  {viewName(view)}
                  <Icon name="chevron-down" />
                </Button>
              }
            >
              {[undefined, ...viewsOf(work)].map((one) => (
                <MenuItem
                  key={one ?? "short"}
                  name={viewName(one)}
                  isCurrent={one === view}
                  onAction={() => onChange(withView(href, one))}
                />
              ))}
            </Menu>
          ) : (
            view && <span>{viewName(view)}</span>
          )}
        </>
      }
    >
      {error && !work && <p className={styles.rest}>{errorWords(error)}</p>}
      {parts && <Tickets work={work} parts={parts} view={view} />}
    </Part>
  );
}

function Tickets({
  work,
  parts,
  view,
}: {
  readonly work: Work;
  readonly parts: ReturnType<typeof partsOfTracker>;
  readonly view?: TrackerView;
}) {
  const { shown, done, count } = parts;
  const rest = restWords(parts, view);
  return (
    <>
      {count > 0 && !view && (
        <div
          role="img"
          aria-label={`${done} of ${count} are done`}
          className={styles.progress}
        >
          <span style={{ width: `${(100 * done) / count}%` }} />
        </div>
      )}
      {shown.length > 0 && (
        <ul className={styles.tickets}>
          {shown.map((ticket) => (
            <li key={ticket.id}>
              <span className={styles.key}>{work.keyOf(ticket)}</span>
              <span className={styles.title}>{ticket.title}</span>
              <StateWord {...work.columnOf(ticket)} />
            </li>
          ))}
        </ul>
      )}
      {rest && <p className={styles.rest}>{rest}</p>}
    </>
  );
}
