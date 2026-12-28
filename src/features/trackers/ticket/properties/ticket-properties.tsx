import { Button } from "react-aria-components";
import {
  Banner,
  DayMenu,
  Icon,
  MenuItem,
} from "../../../../components/controls";
import { FindMenu } from "../../../../components/lists";
import type { ItemSummary } from "../../../../ipc/types/item-summary";
import type { TicketProperty } from "../../../../ipc/types/ticket-property";
import type { TicketSummary } from "../../../../ipc/types/ticket-summary";
import type { TrackerAt } from "../../../../ipc/types/tracker-at";
import { KindIcon } from "../../../../records/item";
import type { LinkedPulls } from "../../../../records/pull-request";
import { dayName, dayOf, nearDays } from "../../../../records/reminder";
import {
  EpicDot,
  isWork,
  KindMark,
  priorities,
  PriorityMark,
  priorityWords,
  StateWord,
  ticketWords,
  useTicket,
  useTicketTask,
  usualPoints,
  type Work,
  workKinds,
} from "../../../../records/tracker";
import { errorWords } from "../../../../records/words";
import { LinkPicker } from "../../../items";
import details from "../../../items/details/details.module.css";
import { Choice } from "./choice";
import { LabelPicker } from "./label-picker";
import { Mark } from "./mark";
import { PullOfTicket } from "./pull-of-ticket";
import { Row } from "./row";
import styles from "./ticket-properties.module.css";

const NO_EPIC = "none";

export interface TicketPropertiesProps {
  readonly tracker: TrackerAt;
  readonly work: Work;
  readonly summary: TicketSummary;
  readonly now: Date;
  /** The plans, documents and canvases of the project. */
  readonly items: readonly ItemSummary[];
  readonly onOpen: (ticketId: string) => void;
  readonly onOpenItem: (id: string) => void;
  readonly pulls: LinkedPulls;
}

/** The choices about a ticket, each with a menu, and the plans, documents and canvases that it is linked to. */
export function TicketProperties({
  tracker,
  work,
  summary,
  now,
  items,
  onOpen,
  onOpenItem,
  pulls,
}: TicketPropertiesProps) {
  const { id, kind, labels, points, due, priority } = summary;
  const task = useTicketTask(tracker);
  const { data: ticket } = useTicket(tracker, id);
  const set = (...properties: TicketProperty[]) =>
    task.mutate({ id, do: "arrange", properties });
  const link = (itemId: string, isLinked: boolean) =>
    task.mutate({ id, do: "link", itemId, isLinked });
  const { usesSprints } = work.tracker.details;
  const isOfWork = isWork(summary);
  const epic = work.epicOf(summary);
  const sprint = work.sprintOf(summary);
  const column = work.columnOf(summary);
  const whole = kind === "subtask" ? work.ticket(summary.parentId) : undefined;
  const today = dayOf(now);
  const linkable = items.filter((item) => item.kind !== "scratch");
  const linked = linkable.filter((item) => ticket?.linked.includes(item.id));
  const others = linkable.filter((item) => !linked.includes(item));

  return (
    <>
      <section aria-label="Properties">
        {isOfWork ? (
          <Choice
            name="Type"
            value={
              <>
                <Mark>
                  <KindMark kind={kind} />
                </Mark>
                {ticketWords[kind]}
              </>
            }
          >
            {workKinds.map((one) => (
              <MenuItem
                key={one}
                icon={<KindMark kind={one} />}
                name={ticketWords[one]}
                isCurrent={one === kind}
                onAction={() => set({ name: "kind", value: one })}
              />
            ))}
          </Choice>
        ) : (
          <Row name="Type">
            <span className={styles.still}>
              <Mark>
                <KindMark kind={kind} />
              </Mark>
              {ticketWords[kind]}
            </span>
          </Row>
        )}
        {whole && (
          <Row name="Part of">
            <Button className={styles.value} onPress={() => onOpen(whole.id)}>
              <span className={styles.cut}>
                {work.keyOf(whole)} {whole.title}
              </span>
            </Button>
          </Row>
        )}
        {kind !== "epic" && (
          <Choice name="Status" value={<StateWord {...column} />}>
            {work.columns.map(({ id, name }) => (
              <MenuItem
                key={id}
                name={name}
                isCurrent={id === column.id}
                onAction={() => set({ name: "column", value: id })}
              />
            ))}
          </Choice>
        )}
        <Choice
          name="Priority"
          value={
            <>
              <Mark>
                <PriorityMark priority={priority} />
              </Mark>
              {priorityWords[priority]}
            </>
          }
        >
          {priorities.map((one) => (
            <MenuItem
              key={one}
              icon={<PriorityMark priority={one} />}
              name={priorityWords[one]}
              isCurrent={one === priority}
              onAction={() => set({ name: "priority", value: one })}
            />
          ))}
        </Choice>
        {isOfWork && (
          <Row name="Epic">
            <FindMenu
              label="Epic"
              trigger={
                <Button aria-label="Epic" className={styles.value}>
                  {epic ? (
                    <>
                      <Mark>
                        <EpicDot colour={epic.colour} />
                      </Mark>
                      <span className={styles.cut}>{epic.title}</span>
                    </>
                  ) : (
                    "None"
                  )}
                </Button>
              }
              rows={[
                { id: NO_EPIC, name: "None", isCurrent: !epic },
                ...work.epics.map(({ id, title, colour }) => ({
                  id,
                  name: title,
                  icon: <EpicDot colour={colour} />,
                  isCurrent: id === epic?.id,
                })),
              ]}
              onPick={(id) =>
                set({ name: "epic", value: id === NO_EPIC ? null : id })
              }
            />
          </Row>
        )}
        {epic && (
          <Row name="">
            <Button className={styles.value} onPress={() => onOpen(epic.id)}>
              <Icon name="right" />
              Open the epic
            </Button>
          </Row>
        )}
        {isOfWork && usesSprints && (
          <>
            <Choice
              name="Sprint"
              value={sprint ? `Sprint ${sprint.number}` : "Backlog"}
            >
              <MenuItem
                name="Backlog"
                isCurrent={!sprint}
                onAction={() => set({ name: "sprint", value: null })}
              />
              {work.openSprints.map(({ id, number }) => (
                <MenuItem
                  key={id}
                  name={`Sprint ${number}`}
                  isCurrent={id === sprint?.id}
                  onAction={() => set({ name: "sprint", value: id })}
                />
              ))}
            </Choice>
            <Choice name="Points" value={points ?? "None"}>
              <MenuItem
                name="None"
                isCurrent={points === null}
                onAction={() => set({ name: "points", value: null })}
              />
              {usualPoints.map((one) => (
                <MenuItem
                  key={one}
                  name={String(one)}
                  isCurrent={one === points}
                  onAction={() => set({ name: "points", value: one })}
                />
              ))}
            </Choice>
          </>
        )}
        <Row name="Due">
          <span className={styles.day}>
            <DayMenu
              label={due ? `Due ${dayName(due, today)}` : "Due"}
              tone={
                due && due < today && !work.isDone(summary) ? "late" : "set"
              }
              days={nearDays(today)}
              first={today}
              chosen={due ?? undefined}
              onChoose={(day) => set({ name: "due", value: day })}
              more={
                due && (
                  <MenuItem
                    name="No day"
                    onAction={() => set({ name: "due", value: null })}
                  />
                )
              }
            >
              {due ? dayName(due, today) : "None"}
            </DayMenu>
          </span>
        </Row>
        <Row name="Labels">
          <LabelPicker
            labels={labels}
            known={work.labels}
            onChange={(labels) => set({ name: "labels", value: [...labels] })}
          />
        </Row>
      </section>
      <section aria-label="Linked here">
        <h3 className={details.label}>Linked here</h3>
        {linked.length > 0 && (
          <ul className={details.list}>
            {linked.map(({ id, kind, title }) => (
              <li key={id} className={details.link}>
                <Button className={details.row} onPress={() => onOpenItem(id)}>
                  <KindIcon kind={kind} />
                  <span className={details.name}>{title}</span>
                </Button>
                <Button
                  aria-label={`Remove the link to ${title}`}
                  className={details.remove}
                  onPress={() => link(id, false)}
                >
                  <Icon name="close" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        {summary.pullRequests.length > 0 && (
          <ul aria-label="Pull requests" className={details.list}>
            {summary.pullRequests.map((link) => (
              <PullOfTicket
                key={link.id}
                link={link}
                pulls={pulls}
                onUnlink={() =>
                  task.mutate({
                    id,
                    do: "unlink-pull-request",
                    linkId: link.id,
                  })
                }
              />
            ))}
          </ul>
        )}
        {others.length > 0 ? (
          <LinkPicker
            label="Link a plan, document or canvas"
            items={others}
            onPick={(id) => link(id, true)}
          />
        ) : (
          linked.length + summary.pullRequests.length === 0 && (
            <p className={details.nothing}>
              There is no plan, document or canvas here to link to yet.
            </p>
          )
        )}
      </section>
      {task.error && <Banner>{errorWords(task.error)}</Banner>}
    </>
  );
}
