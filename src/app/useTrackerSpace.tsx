import { type ReactNode, useState } from "react";
import { Banner } from "../components/Banner";
import { askedOf, linkedPulls } from "../features/github/linked";
import { pullRequestTabId } from "../features/github/places";
import { useLinkedPulls } from "../features/github/queries";
import { TicketsOfPullRequest } from "../features/trackers/LinkedPullRequests";
import { LinkedTickets } from "../features/trackers/LinkedTickets";
import { KindMark, TrackerIcon } from "../features/trackers/Marks";
import { trackerTabAt, trackerTabId } from "../features/trackers/places";
import {
  useTrackers,
  useTrackersAt,
  useWork,
} from "../features/trackers/queries";
import {
  TicketBeside,
  TicketDetails,
  TicketPage,
} from "../features/trackers/TicketViews";
import type { TicketWritings } from "../features/trackers/ticketWritings";
import {
  DeleteTicket,
  NewTicket,
  NewTracker,
} from "../features/trackers/TrackerDialogs";
import { TrackerList } from "../features/trackers/TrackerList";
import { startOf, TrackerPage } from "../features/trackers/TrackerPage";
import { TrackersPanel } from "../features/trackers/TrackersPanel";
import { firstView, type TrackerView } from "../features/trackers/view";
import { errorWords } from "../features/words";
import type { Codebase } from "../ipc/types/Codebase";
import type { ItemSummary } from "../ipc/types/ItemSummary";
import type { TicketKind } from "../ipc/types/TicketKind";
import type { TicketProperty } from "../ipc/types/TicketProperty";
import styles from "./Frame.module.css";
import type { Tab } from "./Tabs";

export interface TrackerSpaceOptions {
  readonly workspaceId: string;
  /** The project on screen. Only a project has trackers. */
  readonly projectId?: string;
  /** Every tab of the project. */
  readonly tabs: readonly string[];
  /** The ones on screen, one of each side of the page, and the one of them that is in use. */
  readonly shownIds: readonly string[];
  readonly openId?: string;
  readonly items: readonly ItemSummary[];
  /** Those of the project. */
  readonly codebases?: readonly Codebase[];
  readonly writings: TicketWritings;
  readonly now: Date;
  /** What the menu of a tracker offers to pin it to a home page. */
  readonly pinsOf: (id: string) => ReactNode;
  /** Goes to a tab, of a tracker, of a ticket or of an item. */
  readonly onOpen: (id: string) => void;
  /** Opens a tab in another window too. */
  readonly onOpenWindow: (id: string) => void;
  readonly onClose: (ids: readonly string[]) => void;
}

type Ask =
  | { readonly do: "new-tracker" }
  | {
      readonly do: "new-ticket";
      readonly kind: TicketKind;
      readonly properties: readonly TicketProperty[];
    }
  | {
      readonly do: "delete-ticket";
      readonly trackerId: string;
      readonly id: string;
    };

/**
 * The trackers of the open project: what each part of the window shows of them. They have a panel at the left of
 * their own, and stand in the one row of tabs with everything else.
 */
export function useTrackerSpace({
  workspaceId,
  projectId,
  tabs,
  shownIds,
  openId,
  items,
  codebases = [],
  writings,
  now,
  pinsOf,
  onOpen,
  onOpenWindow,
  onClose,
}: TrackerSpaceOptions) {
  const trackers = useTrackers(workspaceId, projectId);
  const [views, setViews] = useState<Readonly<Record<string, TrackerView>>>({});
  const [ask, setAsk] = useState<Ask>();
  const list = trackers.data;
  const known = new Set(list?.map(({ tracker }) => tracker.id));
  const places = tabs.flatMap((id) => trackerTabAt(id) ?? []);
  const ids = [...new Set(places.map(({ trackerId }) => trackerId))];
  const { works, error, onRetry } = useWork(
    useTrackersAt(
      workspaceId,
      projectId,
      ids.filter((id) => known.has(id)),
    ),
  );

  const open = (trackerId: string, ticketId?: string) =>
    onOpen(trackerTabId({ trackerId, ticketId }));
  // Of the trackers on screen alone, because GitHub is asked for it.
  const shown = new Set(shownIds.map((id) => trackerTabAt(id)?.trackerId));
  const links = [...shown].flatMap(
    (id) =>
      (id && works.get(id)?.tickets.flatMap((one) => one.pullRequests)) || [],
  );
  const pulls = linkedPulls(
    codebases,
    useLinkedPulls(workspaceId, projectId, askedOf(codebases, links)),
    (link) => onOpen(pullRequestTabId(link)),
  );
  const setView = (trackerId: string, change: Partial<TrackerView>) =>
    setViews((all) => ({
      ...all,
      [trackerId]: { ...(all[trackerId] ?? firstView), ...change },
    }));
  const close = () => setAsk(undefined);
  const newTracker = () => setAsk({ do: "new-tracker" });
  const newTicket = (
    kind: TicketKind,
    properties: readonly TicketProperty[] = [],
  ) => setAsk({ do: "new-ticket", kind, properties });

  const askToDelete = (trackerId: string, id: string) =>
    setAsk({ do: "delete-ticket", trackerId, id });

  /** What is known of the tracker or the ticket whose tab has that id. */
  const placeAt = (id?: string) => {
    const place = trackerTabAt(id);
    const work = place && works.get(place.trackerId);
    const ticket = work?.ticket(place?.ticketId);
    // One that is gone has no page. Until it is read, nothing is known of it.
    const isOpen =
      place !== undefined &&
      (!list || known.has(place.trackerId)) &&
      (!place.ticketId || !work || ticket !== undefined);
    const at =
      projectId && place
        ? { workspaceId, projectId, id: place.trackerId }
        : undefined;
    const view = (place && views[place.trackerId]) ?? firstView;
    const isPage = isOpen && place.ticketId !== undefined;
    const beside = isOpen && !isPage ? work?.ticket(view.besideId) : undefined;
    const shared = at &&
      work && {
        tracker: at,
        work,
        now,
        writings,
        items,
        onOpenItem: onOpen,
        pulls,
      };
    return { place, work, ticket, isOpen, at, view, isPage, beside, shared };
  };

  /** What the window shows of the tab with that id. Nothing of it is there for a tab of anything else. */
  const viewOf = (id?: string) => {
    const { place, work, ticket, isOpen, view, isPage, beside, shared } =
      placeAt(id);
    return {
      /** Whether a tracker or one of its tickets is on screen. */
      isOpen,
      /** The ticket on screen, or else the tracker. */
      recordId:
        isOpen && place
          ? (place.ticketId ?? beside?.id ?? place.trackerId)
          : undefined,
      /** Asks for a new item of the tracker on screen, or nothing while none is. */
      onNew:
        isOpen && work
          ? () => newTicket("task", isPage ? [] : startOf(work, view))
          : undefined,
      /** The way to what is on screen, from the tracker. */
      way:
        isOpen && work
          ? [
              work.tracker.details.name,
              ...(ticket ? [`${work.keyOf(ticket)} ${ticket.title}`] : []),
            ]
          : undefined,

      page: isOpen && place && (
        <>
          {error && !work && (
            <div className={styles.failure}>
              <Banner onRetry={onRetry}>{errorWords(error)}</Banner>
            </div>
          )}
          {shared && !place.ticketId && (
            <TrackerPage
              key={shared.tracker.id}
              pins={pinsOf(shared.tracker.id)}
              at={shared.tracker}
              work={shared.work}
              view={view}
              onView={(change) => setView(place.trackerId, change)}
              now={now}
              pulls={pulls}
              onOpenTab={(id) => open(place.trackerId, id)}
              onOpenWindow={() =>
                onOpenWindow(trackerTabId({ trackerId: place.trackerId }))
              }
              onNew={(properties) => newTicket("task", properties)}
              onDelete={({ id }) => askToDelete(place.trackerId, id)}
              onDeleted={() => {
                writings.drop(place.trackerId);
                onClose(
                  tabs.filter(
                    (id) => trackerTabAt(id)?.trackerId === place.trackerId,
                  ),
                );
              }}
            />
          )}
          {shared && ticket && (
            <TicketPage
              key={ticket.id}
              {...shared}
              summary={ticket}
              onOpen={(id) => open(place.trackerId, id)}
              onOpenTracker={() => open(place.trackerId)}
              onDelete={() => askToDelete(place.trackerId, ticket.id)}
            />
          )}
        </>
      ),

      /** The ticket that is open beside the board. */
      beside: shared && beside && (
        <TicketBeside
          {...shared}
          summary={beside}
          onOpen={(id) => setView(shared.tracker.id, { besideId: id })}
          onOpenTab={() => {
            setView(shared.tracker.id, { besideId: undefined });
            open(shared.tracker.id, beside.id);
          }}
          onDelete={() => askToDelete(shared.tracker.id, beside.id)}
          onClose={() => setView(shared.tracker.id, { besideId: undefined })}
        />
      ),

      /** What is known of the ticket that has the page. */
      details:
        shared && ticket
          ? (onHide: () => void) => (
              <TicketDetails
                key={ticket.id}
                {...shared}
                summary={ticket}
                onOpen={(id) => open(shared.tracker.id, id)}
                onHide={onHide}
              />
            )
          : undefined,
    };
  };

  const { place, work, isOpen, at, isPage } = placeAt(openId);
  /** Shows a ticket where the person is: beside the board, or in a tab. */
  const show = (trackerId: string, ticketId: string) =>
    isPage
      ? open(trackerId, ticketId)
      : setView(trackerId, { besideId: ticketId });
  // It can be of the tracker on the other side, whose open ticket stays in sight.
  const workOfAsked =
    ask?.do === "delete-ticket" ? works.get(ask.trackerId) : undefined;
  const deleted =
    ask?.do === "delete-ticket" ? workOfAsked?.ticket(ask.id) : undefined;

  return {
    viewOf,
    isCovered: ask !== undefined,

    /** Whether the tab with that id is of a tracker or a ticket that is gone, as far as it was read. */
    isGone(id: string) {
      const place = trackerTabAt(id);
      if (!place || !list) return false;
      const work = works.get(place.trackerId);
      return (
        !known.has(place.trackerId) ||
        (place.ticketId !== undefined &&
          work?.ticket(place.ticketId) === undefined &&
          work !== undefined)
      );
    },

    /** The tab with that id, or nothing for a tab of anything else, or of what is gone. */
    tab(id: string): Tab | undefined {
      const place = trackerTabAt(id);
      if (!place) return undefined;
      const { trackerId, ticketId } = place;
      if (!ticketId) {
        const tracker = list?.find(({ tracker }) => tracker.id === trackerId);
        return (
          tracker && {
            id,
            icon: <TrackerIcon />,
            title: tracker.tracker.details.name,
          }
        );
      }
      const work = works.get(trackerId);
      const ticket = work?.ticket(ticketId);
      return (
        ticket && {
          id,
          icon: <KindMark kind={ticket.kind} />,
          title: `${work!.keyOf(ticket)} ${ticket.title}`,
        }
      );
    },

    panel: (onHide: () => void) => (
      <TrackersPanel
        trackers={list}
        error={trackers.error}
        onRetry={() => void trackers.refetch()}
        work={isOpen ? work : undefined}
        openTrackerId={isOpen ? place?.trackerId : undefined}
        openTicketId={isOpen ? place?.ticketId : undefined}
        onOpen={open}
        onOpenWindow={(trackerId) => onOpenWindow(trackerTabId({ trackerId }))}
        onNew={newTracker}
        onNewEpic={() => newTicket("epic")}
        onHide={onHide}
      />
    ),

    /** The tickets that are linked to an item, for its details. */
    linkedTo: (itemId: string) =>
      projectId && (
        <LinkedTickets
          workspaceId={workspaceId}
          projectId={projectId}
          itemId={itemId}
          onOpen={open}
        />
      ),

    /** The tickets that are linked to a pull request, for its page. */
    linkedToPull: (codebaseId: string, number: number) =>
      projectId &&
      list && (
        <TicketsOfPullRequest
          codebase={{ workspaceId, projectId, id: codebaseId }}
          number={number}
          trackers={list.map(({ tracker }) => ({
            workspaceId,
            projectId,
            id: tracker.id,
          }))}
          onOpen={open}
        />
      ),

    list: <TrackerList trackers={list} onOpen={open} onNew={newTracker} />,

    dialogs: (
      <>
        {ask?.do === "new-tracker" && projectId && (
          <NewTracker
            workspaceId={workspaceId}
            projectId={projectId}
            onCreated={({ id }) => {
              close();
              open(id);
            }}
            onClose={close}
          />
        )}
        {ask?.do === "new-ticket" && at && (
          <NewTicket
            at={at}
            kind={ask.kind}
            properties={ask.properties}
            onCreated={(id) => {
              close();
              show(at.id, id);
            }}
            onClose={close}
          />
        )}
        {deleted && workOfAsked && projectId && (
          <DeleteTicket
            at={{ workspaceId, projectId, id: workOfAsked.tracker.id }}
            work={workOfAsked}
            ticket={deleted}
            onDeleted={() => {
              const trackerId = workOfAsked.tracker.id;
              writings.drop(deleted.id);
              close();
              onClose([trackerTabId({ trackerId, ticketId: deleted.id })]);
              if (views[trackerId]?.besideId === deleted.id)
                setView(trackerId, { besideId: undefined });
            }}
            onClose={close}
          />
        )}
      </>
    ),
  };
}
