import { type ReactNode, useState } from "react";
import {
  Button as AriaButton,
  Input,
  SearchField,
  ToggleButton,
  ToggleButtonGroup,
} from "react-aria-components";
import { v7 as newId } from "uuid";
import { Banner } from "../../components/Banner";
import { Button } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { Menu, MenuItem, MenuLine, MoreMenu } from "../../components/Menu";
import type { Sprint } from "../../ipc/types/Sprint";
import type { TicketProperty } from "../../ipc/types/TicketProperty";
import type { TicketSummary } from "../../ipc/types/TicketSummary";
import type { TrackerAt } from "../../ipc/types/TrackerAt";
import { dayOf } from "../home/days";
import { errorWords } from "../words";
import { BacklogView, type SprintAsk } from "./BacklogView";
import type { LinkedPulls } from "../github/linked";
import { BoardView } from "./BoardView";
import {
  type TicketTask,
  useChangeTracker,
  useRenameColumn,
  useSprintTask,
  useTicketTask,
} from "./queries";
import { laneWords, leftWords } from "./ticketWords";
import {
  DeleteSprint,
  DeleteTracker,
  FinishSprint,
  RenameTracker,
  SprintForm,
} from "./TrackerDialogs";
import styles from "./TrackerPage.module.css";
import { isBoard, type TrackerView } from "./view";
import { count, found, type LaneKind, pointsOf, type Work } from "./work";

export interface TrackerPageProps {
  readonly at: TrackerAt;
  readonly work: Work;
  readonly view: TrackerView;
  readonly onView: (change: Partial<TrackerView>) => void;
  readonly now: Date;
  readonly onOpenTab: (ticketId: string) => void;
  /** Opens the tracker in another window too. */
  readonly onOpenWindow: () => void;
  /** Asks for a new item, which starts with these. */
  readonly onNew: (properties: readonly TicketProperty[]) => void;
  readonly onDelete: (ticket: TicketSummary) => void;
  readonly onDeleted: () => void;
  /** What pins it to a home page. */
  readonly pins: ReactNode;
  readonly pulls: LinkedPulls;
}

type Ask =
  | { readonly do: "rename" | "delete" }
  | { readonly do: SprintAsk; readonly sprint: Sprint };

/** What a new item starts with where the person looks: on the board of a sprint it is in that one. */
export const startOf = (
  work: Work,
  view: TrackerView,
): readonly TicketProperty[] =>
  work.tracker.details.usesSprints && work.running && isBoard(view, work)
    ? [{ name: "sprint", value: work.running.id }]
    : [];

/** A tracker: its board, or its lists, with what is above both. */
export function TrackerPage({
  at,
  work,
  view,
  onView,
  now,
  onOpenTab,
  onOpenWindow,
  onNew,
  onDelete,
  onDeleted,
  pins,
  pulls,
}: TrackerPageProps) {
  const { tracker, running } = work;
  const { name, usesSprints } = tracker.details;
  const today = dayOf(now);
  const showsBoard = isBoard(view, work);
  const [ask, setAsk] = useState<Ask>();
  const [isRenaming, setRenaming] = useState(false);
  const [addingTo, setAddingTo] = useState<string>();
  const task = useTicketTask(at);
  const sprintTask = useSprintTask(at);
  const change = useChangeTracker();
  const rename = useRenameColumn();
  const error = task.error ?? sprintTask.error ?? change.error ?? rename.error;
  const close = () => setAsk(undefined);
  const show = (shows: TrackerView["shows"]) => {
    setRenaming(false);
    setAddingTo(undefined);
    onView({ shows });
  };

  const shared = {
    work,
    today,
    openId: view.besideId,
    onTask: (id: string, what: TicketTask) => task.mutate({ id, ...what }),
    onCreate: (title: string, properties: readonly TicketProperty[]) =>
      task
        .mutateAsync({
          id: newId(),
          do: "create",
          start: { kind: "task", title, partOf: null },
          properties,
        })
        .then(
          () => true,
          () => false,
        ),
    onOpen: (id: string) => onView({ besideId: id }),
    onOpenTab,
    onDelete,
  };
  const onBoard = found(
    work,
    usesSprints
      ? work.work.filter(({ sprintId }) => running && sprintId === running.id)
      : work.work,
    view.find,
  );
  const hasBoard = !usesSprints || running !== undefined;
  const isNothingFound = view.find.trim() !== "" && onBoard.length === 0;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={`selectable ${styles.name}`}>{name}</h1>
        <ToggleButtonGroup
          aria-label="View"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[showsBoard ? "board" : "lists"]}
          onSelectionChange={([shows]) => show(shows as TrackerView["shows"])}
          className={styles.views}
        >
          {(usesSprints
            ? (["lists", "board"] as const)
            : (["board", "lists"] as const)
          ).map((shows) => (
            <ToggleButton key={shows} id={shows} className={styles.view}>
              {shows === "board" ? "Board" : usesSprints ? "Backlog" : "List"}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <SearchField
          aria-label="Find in this tracker"
          value={view.find}
          onChange={(find) => onView({ find })}
          className={styles.find}
        >
          <Icon name="find" />
          <Input placeholder="Find" className={styles.typed} />
        </SearchField>
        {showsBoard && (
          <Menu
            label="Swimlanes"
            trigger={
              <AriaButton
                aria-label={`Swimlanes: ${laneWords[view.lanes]}`}
                className={styles.lanes}
              >
                <Icon name="lanes" />
                <span className={styles.lanesName}>Swimlanes:</span>
                {laneWords[view.lanes]}
                <Icon name="chevron-down" />
              </AriaButton>
            }
          >
            {(Object.keys(laneWords) as LaneKind[]).map((lanes) => (
              <MenuItem
                key={lanes}
                name={laneWords[lanes]}
                isCurrent={lanes === view.lanes}
                onAction={() => onView({ lanes, closed: [] })}
              />
            ))}
          </Menu>
        )}
        <Button kind="primary" onPress={() => onNew(startOf(work, view))}>
          New item
        </Button>
        <MoreMenu>
          <MenuItem
            icon={<Icon name="clock" />}
            name="Use sprints"
            isCurrent={usesSprints}
            onAction={() => {
              change.mutate({
                tracker: at,
                revision: tracker.revision,
                details: { ...tracker.details, usesSprints: !usesSprints },
              });
              onView({ shows: undefined });
            }}
          />
          {hasBoard && (
            <MenuItem
              icon={<Icon name="lanes" />}
              name="Rename columns"
              onAction={() => {
                show("board");
                setRenaming(true);
              }}
            />
          )}
          <MenuItem
            icon={<Icon name="pencil" />}
            name="Rename tracker…"
            onAction={() => setAsk({ do: "rename" })}
          />
          <MenuItem
            icon={<Icon name="open" />}
            name="Open in new window"
            onAction={onOpenWindow}
          />
          {pins}
          <MenuLine />
          <MenuItem
            icon={<Icon name="trash" />}
            name="Delete tracker…"
            onAction={() => setAsk({ do: "delete" })}
          />
        </MoreMenu>
      </header>
      {error && (
        <div className={styles.failure}>
          <Banner>{errorWords(error)}</Banner>
        </div>
      )}
      {showsBoard && usesSprints && running && (
        <SprintBar
          sprint={running}
          work={work}
          today={today}
          onFinish={() => setAsk({ do: "finish", sprint: running })}
        />
      )}
      {showsBoard && !hasBoard && (
        <div className={styles.none}>
          <h2>No sprint is running</h2>
          <p>
            Plan one in the backlog and start it. Its items then stand here.
          </p>
          <Button onPress={() => show("lists")}>Open the backlog</Button>
        </div>
      )}
      {showsBoard && hasBoard && isNothingFound && (
        <p role="status" className={styles.none}>
          Nothing here has these words.
        </p>
      )}
      {showsBoard && hasBoard && !isNothingFound && (
        <BoardView
          {...shared}
          tickets={onBoard}
          pulls={pulls}
          lanes={view.lanes}
          closed={view.closed}
          onClosed={(closed) => onView({ closed })}
          isRenaming={isRenaming}
          onRenamed={() => setRenaming(false)}
          onRename={(id, name) => rename.mutate({ tracker: at, id, name })}
        />
      )}
      {!showsBoard && (
        <BacklogView
          {...shared}
          find={view.find}
          addingTo={addingTo}
          onAddingTo={setAddingTo}
          onSprint={(what, sprint) => setAsk({ do: what, sprint })}
          onPlan={() =>
            sprintTask.mutate({
              id: newId(),
              do: "create",
              details: { goal: "", days: null },
            })
          }
        />
      )}
      {ask?.do === "rename" && (
        <RenameTracker at={at} tracker={tracker} onClose={close} />
      )}
      {ask?.do === "delete" && !("sprint" in ask) && (
        <DeleteTracker
          at={at}
          tracker={tracker}
          onDeleted={onDeleted}
          onClose={close}
        />
      )}
      {ask && "sprint" in ask && (
        <>
          {(ask.do === "edit" || ask.do === "start") && (
            <SprintForm
              at={at}
              sprint={ask.sprint}
              today={today}
              isStart={ask.do === "start"}
              onDone={() => {
                close();
                if (ask.do === "start") show("board");
              }}
              onClose={close}
            />
          )}
          {ask.do === "finish" && (
            <FinishSprint
              at={at}
              sprint={ask.sprint}
              work={work}
              onDone={() => {
                close();
                show("lists");
              }}
              onClose={close}
            />
          )}
          {ask.do === "delete" && (
            <DeleteSprint
              at={at}
              sprint={ask.sprint}
              onDone={close}
              onClose={close}
            />
          )}
        </>
      )}
    </div>
  );
}

/** The sprint that runs, over its board: what it is for, how much is left of it, and how far it is. */
function SprintBar({
  sprint: { id, number, details },
  work,
  today,
  onFinish,
}: {
  readonly sprint: Sprint;
  readonly work: Work;
  readonly today: string;
  readonly onFinish: () => void;
}) {
  const mine = work.work.filter(({ sprintId }) => sprintId === id);
  const done = mine.filter(work.isDone);
  // Without points it is the items that say how far it is.
  const all = pointsOf(mine);
  const [part, whole, words] = all
    ? [pointsOf(done), all, count(all, "point")]
    : [done.length, mine.length, count(mine.length)];
  return (
    <section aria-label={`Sprint ${number}`} className={styles.sprint}>
      <h2 className={styles.sprintName}>Sprint {number}</h2>
      <span className={`selectable ${styles.goal}`}>{details.goal}</span>
      {details.days && <span>{leftWords(details.days, today)}</span>}
      <svg
        aria-hidden
        width="90"
        height="5"
        viewBox="0 0 90 5"
        className={styles.progress}
      >
        <rect width="90" height="5" rx="2.5" />
        {part > 0 && (
          <rect
            data-meaning="done"
            width={Math.max(5, (90 * part) / whole)}
            height="5"
            rx="2.5"
          />
        )}
      </svg>
      <span>
        {part} of {words}
      </span>
      <Button onPress={onFinish}>Finish sprint…</Button>
    </section>
  );
}
