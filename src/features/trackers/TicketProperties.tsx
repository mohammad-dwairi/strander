import { type ReactNode, useState } from "react";
import {
  Button,
  Checkbox,
  Dialog,
  DialogTrigger,
  Popover,
} from "react-aria-components";
import { Banner } from "../../components/Banner";
import { DayMenu } from "../../components/DayMenu";
import { FindMenu } from "../../components/FindMenu";
import finding from "../../components/FindMenu.module.css";
import { Icon } from "../../components/Icon";
import { Menu, MenuItem } from "../../components/Menu";
import type { ItemSummary } from "../../ipc/types/ItemSummary";
import type { TicketProperty } from "../../ipc/types/TicketProperty";
import type { LinkedPullRequest } from "../../ipc/types/LinkedPullRequest";
import type { LinkedPulls } from "../github/linked";
import { SaidOf } from "../github/Said";
import type { TicketSummary } from "../../ipc/types/TicketSummary";
import type { TrackerAt } from "../../ipc/types/TrackerAt";
import { dayName, dayOf, nearDays } from "../home/days";
import details from "../items/Details.module.css";
import { KindIcon } from "../items/KindIcon";
import { LinkPicker } from "../items/LinkPicker";
import { errorWords } from "../words";
import { EpicDot, KindMark, PriorityMark, StateWord } from "./Marks";
import { useTicket, useTicketTask } from "./queries";
import styles from "./TicketProperties.module.css";
import { ticketWords, usualPoints, workKinds } from "./ticketWords";
import { isWork, priorities, priorityWords, type Work } from "./work";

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

function PullOfTicket({
  link,
  pulls,
  onUnlink,
}: {
  readonly link: LinkedPullRequest;
  readonly pulls: LinkedPulls;
  readonly onUnlink: () => void;
}) {
  const said = pulls.said(link);
  const open = pulls.opens(link);
  const about = (
    <>
      <Icon name="pull-request" />
      <span className={details.name}>#{link.number}</span>
      {said && <SaidOf said={said} />}
    </>
  );
  return (
    <li className={details.link}>
      {open ? (
        <Button className={details.row} onPress={open}>
          {about}
        </Button>
      ) : (
        <span className={details.row}>{about}</span>
      )}
      <Button
        aria-label={`Remove the link to #${link.number}`}
        className={details.remove}
        onPress={onUnlink}
      >
        <Icon name="close" />
      </Button>
    </li>
  );
}

/** Whatever its mark is, each value starts at one edge. */
const Mark = ({ children }: { readonly children: ReactNode }) => (
  <span className={styles.mark}>{children}</span>
);

function Row({
  name,
  children,
}: {
  readonly name: string;
  readonly children: ReactNode;
}) {
  return (
    <div className={styles.row}>
      <span className={styles.name}>{name}</span>
      {children}
    </div>
  );
}

/** One choice among a few, with what it is now on the button that opens the others. */
function Choice({
  name,
  value,
  children,
}: {
  readonly name: string;
  readonly value: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <Row name={name}>
      <Menu
        label={name}
        trigger={
          <Button aria-label={name} className={styles.value}>
            {value}
          </Button>
        }
      >
        {children}
      </Menu>
    </Row>
  );
}

/** The most labels that the core takes, and the most signs of one. */
const MOST_LABELS = 20;
const MOST_LABEL = 40;

/** The labels of a ticket: the ones that the tracker knows are ticked, and Return makes a new one of what is typed. */
function LabelPicker({
  labels,
  known,
  onChange,
}: {
  readonly labels: readonly string[];
  readonly known: readonly string[];
  readonly onChange: (labels: readonly string[]) => void;
}) {
  const [typed, setTyped] = useState("");
  const words = typed.trim().toLowerCase();
  const shown = known.filter((label) => label.toLowerCase().includes(words));
  const add = () => {
    if (!words) return;
    // One that differs in case alone would be a second one of the same.
    const label =
      known.find((label) => label.toLowerCase() === words) ?? typed.trim();
    setTyped("");
    if (!labels.includes(label) && labels.length < MOST_LABELS)
      onChange([...labels, label]);
  };
  return (
    <DialogTrigger
      onOpenChange={(isOpen) => {
        if (!isOpen) setTyped("");
      }}
    >
      <Button aria-label="Labels" className={styles.value}>
        <span className={styles.cut}>{labels.join(", ") || "None"}</span>
      </Button>
      <Popover className={finding.popover} placement="bottom start">
        <Dialog aria-label="Labels" className={finding.picker}>
          <input
            aria-label="Find or add a label"
            placeholder="Find or add a label"
            autoFocus
            value={typed}
            maxLength={MOST_LABEL}
            className={finding.find}
            onChange={({ target }) => setTyped(target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing)
                return;
              event.preventDefault();
              add();
            }}
          />
          <div className={finding.menu}>
            {shown.map((label) => {
              const isOn = labels.includes(label);
              return (
                <Checkbox
                  key={label}
                  className={styles.label}
                  isSelected={isOn}
                  isDisabled={!isOn && labels.length >= MOST_LABELS}
                  onChange={(isOn) =>
                    onChange(
                      isOn
                        ? [...labels, label]
                        : labels.filter((other) => other !== label),
                    )
                  }
                >
                  <span className={styles.tick}>
                    {isOn && <Icon name="check" />}
                  </span>
                  <span className={styles.cut}>{label}</span>
                </Checkbox>
              );
            })}
            {words && !known.some((label) => label.toLowerCase() === words) && (
              <Button className={styles.label} onPress={add}>
                <Icon name="plus" />
                <span className={styles.cut}>Add “{typed.trim()}”</span>
              </Button>
            )}
            {!words && known.length === 0 && (
              <p className={finding.nothing}>Type the first label.</p>
            )}
          </div>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
