import { type ReactNode, useState } from "react";
import {
  Label,
  Radio,
  RadioGroup,
  type RadioProps,
} from "react-aria-components";
import { v7 as newId } from "uuid";
import { DayMenu } from "../../components/DayMenu";
import { Dialog } from "../../components/Dialog";
import { TextField } from "../../components/Fields";
import type { Sprint } from "../../ipc/types/Sprint";
import type { TicketKind } from "../../ipc/types/TicketKind";
import type { TicketProperty } from "../../ipc/types/TicketProperty";
import type { TicketSummary } from "../../ipc/types/TicketSummary";
import type { Tracker } from "../../ipc/types/Tracker";
import type { TrackerAt } from "../../ipc/types/TrackerAt";
import { dayAfter, dayName, nearDays } from "../home/days";
import { errorWords } from "../words";
import { KindMark } from "./Marks";
import {
  useChangeTracker,
  useCreateTracker,
  useDeleteTicket,
  useDeleteTracker,
  useSprintTask,
  useTicketTask,
} from "./queries";
import { MOST_TITLE } from "./TicketBody";
import styles from "./TrackerDialogs.module.css";
import { ticketWords, workKinds } from "./ticketWords";
import {
  cleanKey,
  count,
  isKey,
  keyFor,
  MOST_KEY,
  pointsOf,
  type Work,
} from "./work";

const MOST_NAME = 80;
const wordsOf = (error: Parameters<typeof errorWords>[0] | null) =>
  error ? errorWords(error) : undefined;

export interface NewTrackerProps {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly onCreated: (tracker: Tracker) => void;
  readonly onClose: () => void;
}

/** Asks for a new tracker: which of the two kinds it is, its name, and what the names of its items begin with. */
export function NewTracker({
  workspaceId,
  projectId,
  onCreated,
  onClose,
}: NewTrackerProps) {
  const [id] = useState(() => newId());
  const [kind, setKind] = useState("scrum");
  const [name, setName] = useState("");
  /** Nothing until the person types one, so that it follows the name. */
  const [ownKey, setOwnKey] = useState<string>();
  const create = useCreateTracker();
  const key = ownKey ?? keyFor(name);
  return (
    <Dialog
      title="New tracker"
      action="Create tracker"
      isPending={create.isPending}
      problem={wordsOf(create.error)}
      onSubmit={() =>
        create.mutate(
          {
            tracker: { workspaceId, projectId, id },
            key,
            details: { name: name.trim(), usesSprints: kind === "scrum" },
          },
          { onSuccess: onCreated },
        )
      }
      onClose={onClose}
    >
      <RadioGroup
        aria-label="Kind of tracker"
        value={kind}
        onChange={setKind}
        className={styles.kinds}
      >
        <KindCard
          value="simple"
          name="Simple"
          about="A board where work flows from one column to the next."
        >
          <SimpleSketch />
        </KindCard>
        <KindCard
          value="scrum"
          name="Scrum"
          about="The same board, with a backlog and sprints."
        >
          <ScrumSketch />
        </KindCard>
      </RadioGroup>
      <div className={styles.naming}>
        <TextField
          label="Name"
          value={name}
          onChange={setName}
          validate={(name) => (name.trim() ? null : "Give the tracker a name.")}
          maxLength={MOST_NAME}
          autoFocus
        />
        <TextField
          label="Key"
          value={key}
          onChange={(typed) => setOwnKey(cleanKey(typed))}
          validate={(key) => (isKey(key) ? null : "Two to six letters.")}
          maxLength={MOST_KEY}
        />
      </div>
      <p className={styles.help}>
        Its items are called {key || "KEY"}-1, {key || "KEY"}-2 and so on. You
        can turn sprints on or off later.
      </p>
    </Dialog>
  );
}

function KindCard({
  name,
  about,
  children,
  ...props
}: Pick<RadioProps, "value"> & {
  readonly name: string;
  readonly about: string;
  readonly children: ReactNode;
}) {
  return (
    <Radio {...props} className={styles.kind}>
      {children}
      <span className={styles.kindName}>{name}</span>
      <span>{about}</span>
    </Radio>
  );
}

type Bar = readonly [
  x: number,
  y: number,
  width: number,
  height: number,
  state?: "doing" | "done",
];

const simpleBars: readonly Bar[] = [
  [0, 0, 58, 14],
  [0, 18, 58, 14],
  [66, 0, 58, 14, "doing"],
  [132, 0, 58, 14, "done"],
  [0, 42, 58, 14],
  [66, 42, 58, 14, "doing"],
  [132, 42, 58, 14, "done"],
];
const scrumBars: readonly Bar[] = [
  [0, 0, 80, 10, "doing"],
  [0, 14, 80, 10, "doing"],
  [0, 32, 80, 8],
  [0, 44, 80, 8],
  [0, 56, 80, 8],
  [94, 0, 28, 24],
  [128, 0, 28, 16, "doing"],
  [162, 0, 28, 30, "done"],
];

const Sketch = ({ bars }: { readonly bars: readonly Bar[] }) => (
  <svg aria-hidden viewBox="0 0 190 64" className={styles.sketch}>
    {bars.map(([x, y, width, height, state]) => (
      <rect
        key={`${x} ${y}`}
        {...{ x, y, width, height }}
        rx="2"
        data-meaning={state}
      />
    ))}
  </svg>
);
const SimpleSketch = () => <Sketch bars={simpleBars} />;
const ScrumSketch = () => <Sketch bars={scrumBars} />;

export interface TrackerDialogProps {
  readonly at: TrackerAt;
  readonly tracker: Tracker;
  readonly onClose: () => void;
}

/** Asks for another name of a tracker. Its key stays, because people wrote it elsewhere. */
export function RenameTracker({ at, tracker, onClose }: TrackerDialogProps) {
  const [name, setName] = useState(tracker.details.name);
  const change = useChangeTracker();
  return (
    <Dialog
      title="Rename the tracker"
      action="Rename"
      isPending={change.isPending}
      problem={wordsOf(change.error)}
      onSubmit={() =>
        change.mutate(
          {
            tracker: at,
            revision: tracker.revision,
            details: { ...tracker.details, name: name.trim() },
          },
          { onSuccess: onClose },
        )
      }
      onClose={onClose}
    >
      <TextField
        label="Name"
        value={name}
        onChange={setName}
        validate={(name) => (name.trim() ? null : "Give the tracker a name.")}
        maxLength={MOST_NAME}
        autoFocus
        isSelectedOnFocus
      />
    </Dialog>
  );
}

/** Asks before a tracker goes for good with everything in it. */
export function DeleteTracker({
  at,
  tracker,
  onDeleted,
  onClose,
}: TrackerDialogProps & { readonly onDeleted: () => void }) {
  const remove = useDeleteTracker();
  return (
    <Dialog
      title={`Delete “${tracker.details.name}”?`}
      action="Delete tracker"
      kind="danger"
      isPending={remove.isPending}
      problem={wordsOf(remove.error)}
      onSubmit={() =>
        remove.mutate(
          { tracker: at, revision: tracker.revision },
          { onSuccess: onDeleted },
        )
      }
      onClose={onClose}
    >
      <p>
        The tracker is deleted with all of its items, their comments and files,
        and its sprints. The plans, documents and canvases that they are linked
        to stay. This can’t be undone.
      </p>
    </Dialog>
  );
}

export interface NewTicketProps {
  readonly at: TrackerAt;
  /** What it starts as, before the person says something else. */
  readonly kind: TicketKind;
  /** What else it starts with when it is no epic. */
  readonly properties: readonly TicketProperty[];
  readonly onCreated: (id: string) => void;
  readonly onClose: () => void;
}

const newKinds: readonly TicketKind[] = [...workKinds, "epic"];

/** Asks for a new item, or for an epic that items are put into. */
export function NewTicket({
  at,
  kind: firstKind,
  properties,
  onCreated,
  onClose,
}: NewTicketProps) {
  const [id] = useState(() => newId());
  const [kind, setKind] = useState(firstKind);
  const [title, setTitle] = useState("");
  const task = useTicketTask(at);
  return (
    <Dialog
      title={firstKind === "epic" ? "New epic" : "New item"}
      action="Create"
      isPending={task.isPending}
      problem={wordsOf(task.error)}
      onSubmit={() =>
        task.mutate(
          {
            id,
            do: "create",
            start: { kind, title: title.trim(), partOf: null },
            properties: kind === "epic" ? [] : properties,
          },
          { onSuccess: () => onCreated(id) },
        )
      }
      onClose={onClose}
    >
      <TextField
        label="Title"
        placeholder={
          kind === "epic"
            ? "What do its items work towards?"
            : "What needs doing?"
        }
        value={title}
        onChange={setTitle}
        validate={(title) => (title.trim() ? null : "Give it a title.")}
        maxLength={MOST_TITLE}
        autoFocus
      />
      <RadioGroup
        value={kind}
        onChange={(kind) => setKind(kind as TicketKind)}
        className={styles.group}
      >
        <Label className={styles.label}>Type</Label>
        <div className={styles.types}>
          {newKinds.map((kind) => (
            <Radio key={kind} value={kind} className={styles.type}>
              <KindMark kind={kind} />
              {ticketWords[kind]}
            </Radio>
          ))}
        </div>
      </RadioGroup>
    </Dialog>
  );
}

export interface DeleteTicketProps {
  readonly at: TrackerAt;
  readonly work: Work;
  readonly ticket: TicketSummary;
  readonly onDeleted: () => void;
  readonly onClose: () => void;
}

/** Asks before a ticket goes for good, and says what goes with it and what stays. */
export function DeleteTicket({
  at,
  work,
  ticket,
  onDeleted,
  onClose,
}: DeleteTicketProps) {
  const remove = useDeleteTicket();
  const parts = work.partsOf(ticket).length;
  const isEpic = ticket.kind === "epic";
  return (
    <Dialog
      title={`Delete “${ticket.title}”?`}
      action={isEpic ? "Delete epic" : "Delete item"}
      kind="danger"
      isPending={remove.isPending}
      problem={wordsOf(remove.error)}
      onSubmit={() =>
        remove.mutate(
          { tracker: at, id: ticket.id, revision: ticket.revision },
          { onSuccess: onDeleted },
        )
      }
      onClose={onClose}
    >
      <p>
        {work.keyOf(ticket)} is deleted with its comments and files
        {!isEpic && parts > 0 && ` and its ${count(parts, "subtask")}`}.
        {isEpic && parts > 0 && " Its items stay, without an epic."} This can’t
        be undone.
      </p>
    </Dialog>
  );
}

/** How long a sprint is until the person says something else, in days. */
const USUAL_LENGTH = 14;

export interface SprintDialogProps {
  readonly at: TrackerAt;
  readonly sprint: Sprint;
  readonly today: string;
  readonly onDone: () => void;
  readonly onClose: () => void;
}

/** What a person says about a sprint, before it starts or at any time: what it is for, and its days. */
export function SprintForm({
  at,
  sprint,
  today,
  isStart,
  onDone,
  onClose,
}: SprintDialogProps & { readonly isStart: boolean }) {
  const { id, number, revision, details } = sprint;
  const [goal, setGoal] = useState(details.goal);
  const [days, setDays] = useState(
    details.days ??
      (isStart
        ? { first: today, last: dayAfter(today, USUAL_LENGTH - 1) }
        : null),
  );
  const task = useSprintTask(at);
  const lengths = days
    ? [1, 2, 3, 4].map((weeks) => {
        const day = dayAfter(days.first, weeks * 7 - 1);
        return {
          day,
          name: count(weeks, "week"),
          date: dayName(day, today),
        };
      })
    : [];
  return (
    <Dialog
      title={isStart ? `Start Sprint ${number}` : `Sprint ${number}`}
      action={isStart ? "Start sprint" : "Save"}
      isPending={task.isPending}
      problem={wordsOf(task.error)}
      onSubmit={() =>
        task.mutate(
          {
            id,
            do: isStart ? "start" : "change",
            revision,
            details: { goal: goal.trim(), days },
          },
          { onSuccess: onDone },
        )
      }
      onClose={onClose}
    >
      <TextField
        label="Goal (optional)"
        placeholder="What is true once it is over?"
        value={goal}
        onChange={setGoal}
        maxLength={300}
        autoFocus
      />
      <div className={styles.days}>
        <span>From</span>
        <DayMenu
          label="First day"
          tone="set"
          days={nearDays(today)}
          first={days && days.first < today ? days.first : today}
          chosen={days?.first}
          onChoose={(first) =>
            setDays({
              first,
              last:
                days && days.last >= first
                  ? days.last
                  : dayAfter(first, USUAL_LENGTH - 1),
            })
          }
        >
          {days ? dayName(days.first, today) : "Choose a day"}
        </DayMenu>
        {days && (
          <>
            <span>to</span>
            <DayMenu
              label="Last day"
              tone="set"
              days={lengths}
              first={days.first}
              chosen={days.last}
              onChoose={(last) => setDays({ ...days, last })}
            >
              {dayName(days.last, today)}
            </DayMenu>
          </>
        )}
      </div>
    </Dialog>
  );
}

const TO_BACKLOG = "backlog";

/** Says how a sprint went, and asks where the rest of it goes. */
export function FinishSprint({
  at,
  sprint,
  work,
  onDone,
  onClose,
}: Omit<SprintDialogProps, "today"> & { readonly work: Work }) {
  const next = work.planned[0];
  const [to, setTo] = useState(next?.id ?? TO_BACKLOG);
  const task = useSprintTask(at);
  const mine = work.work.filter(({ sprintId }) => sprintId === sprint.id);
  const done = mine.filter(work.isDone);
  const left = mine.length - done.length;
  return (
    <Dialog
      title={`Finish Sprint ${sprint.number}?`}
      action="Finish sprint"
      isPending={task.isPending}
      problem={wordsOf(task.error)}
      onSubmit={() =>
        task.mutate(
          {
            id: sprint.id,
            do: "finish",
            nextId: to === TO_BACKLOG ? null : to,
          },
          { onSuccess: onDone },
        )
      }
      onClose={onClose}
    >
      <p>
        {done.length} of {count(mine.length)} {done.length === 1 ? "is" : "are"}{" "}
        done, for {pointsOf(done)} of {count(pointsOf(mine), "point")}.
      </p>
      {left > 0 && (
        <RadioGroup value={to} onChange={setTo} className={styles.group}>
          <Label className={styles.label}>
            {left === 1
              ? "Where should the other one go?"
              : `Where should the other ${left} go?`}
          </Label>
          {next && (
            <Radio value={next.id} className={styles.choice}>
              To Sprint {next.number}
            </Radio>
          )}
          <Radio value={TO_BACKLOG} className={styles.choice}>
            Back to the backlog
          </Radio>
        </RadioGroup>
      )}
    </Dialog>
  );
}

/** Asks before a sprint that never ran goes. */
export function DeleteSprint({
  at,
  sprint,
  onDone,
  onClose,
}: Omit<SprintDialogProps, "today">) {
  const task = useSprintTask(at);
  return (
    <Dialog
      title={`Delete Sprint ${sprint.number}?`}
      action="Delete sprint"
      kind="danger"
      isPending={task.isPending}
      problem={wordsOf(task.error)}
      onSubmit={() =>
        task.mutate(
          { id: sprint.id, do: "delete", revision: sprint.revision },
          { onSuccess: onDone },
        )
      }
      onClose={onClose}
    >
      <p>
        The sprint is deleted. Its items go back to the backlog. This can’t be
        undone.
      </p>
    </Dialog>
  );
}
