import { useState } from "react";
import { Button } from "react-aria-components";
import { IconButton } from "../../../components/controls";
import type { LinkedPulls } from "../../../records/pull-request";
import {
  changeForLane,
  EpicDot,
  type LaneKind,
  lanesOf,
  PriorityMark,
  type Target,
} from "../../../records/tracker";
import { useMoveTickets } from "../drag";
import { NewLine } from "../new-line";
import { MOST_TITLE } from "../ticket";
import { TicketCard } from "../ticket-card";
import styles from "./board-view.module.css";
import { ColumnName } from "./column-name";
import { useShown } from "./use-shown";
import type { ViewProps } from "./view-props";

export interface BoardViewProps extends ViewProps {
  readonly lanes: LaneKind;
  /** The lanes that show nothing but their name. */
  readonly closed: readonly string[];
  readonly onClosed: (closed: readonly string[]) => void;
  readonly isRenaming: boolean;
  readonly onRenamed: () => void;
  readonly onRename: (columnId: string, name: string) => void;
  readonly pulls: LinkedPulls;
}

const targetId = (laneId: string, columnId: string) => `${laneId}/${columnId}`;

/** The board: a column for each state, and lanes across them when the person parts it. */
export function BoardView({
  work,
  tickets,
  today,
  openId,
  onTask,
  onCreate,
  onOpen,
  onOpenTab,
  onDelete,
  lanes: by,
  closed,
  onClosed,
  isRenaming,
  onRenamed,
  onRename,
  pulls,
}: BoardViewProps) {
  const { columns, running, tracker } = work;
  const [addingTo, setAddingTo] = useState<string>();
  const more = useShown();
  const lanes = lanesOf(work, tickets, by).map((lane) => ({
    ...lane,
    isClosed: by !== "none" && closed.includes(lane.id),
    targets: columns.map((column): Target => ({
      id: targetId(lane.id, column.id),
      tickets: lane.tickets.filter(({ columnId }) => columnId === column.id),
      change: (ticket) => [
        ...(ticket.columnId === column.id
          ? []
          : [{ name: "column", value: column.id } as const]),
        ...changeForLane(ticket, lane.id, by),
      ],
    })),
  }));
  const { handlers, over } = useMoveTickets({
    work,
    targets: lanes.flatMap(({ targets }) => targets),
    beside: (id, step) => {
      const row = lanes.find(({ targets }) =>
        targets.some((target) => target.id === id),
      );
      const at = row?.targets.findIndex((target) => target.id === id) ?? 0;
      return row?.targets[at + step]?.id;
    },
    onTask,
    onOpen,
    onOpenTab,
    onDelete,
  });

  return (
    <div data-scroller className={styles.scroller}>
      <div
        className={styles.board}
        style={{ minWidth: columns.length * LEAST_COLUMN }}
      >
        <div className={styles.names}>
          {columns.map(({ id, name }, place) => (
            <div key={id} className={styles.name}>
              {isRenaming ? (
                <ColumnName
                  name={name}
                  isFirst={place === 0}
                  onRename={(name) => onRename(id, name)}
                  onEnd={onRenamed}
                />
              ) : (
                <>
                  <h2>{name}</h2>
                  <span className={styles.count}>
                    {tickets.filter(({ columnId }) => columnId === id).length}
                  </span>
                </>
              )}
            </div>
          ))}
        </div>
        {lanes.map((lane) => (
          <section key={lane.id} aria-label={lane.name}>
            {by !== "none" && (
              <header className={styles.lane}>
                <IconButton
                  icon={lane.isClosed ? "chevron-right" : "chevron-down"}
                  label={`${lane.isClosed ? "Show" : "Hide"} ${lane.name}`}
                  onPress={() =>
                    onClosed(
                      lane.isClosed
                        ? closed.filter((id) => id !== lane.id)
                        : [...closed, lane.id],
                    )
                  }
                />
                {lane.priority ? (
                  <PriorityMark priority={lane.priority} />
                ) : (
                  by === "epic" && <EpicDot colour={lane.colour} />
                )}
                {lane.epicId ? (
                  <Button
                    className={styles.epic}
                    onPress={() => onOpen(lane.epicId!)}
                  >
                    {lane.name}
                  </Button>
                ) : (
                  <h3 className={styles.laneName}>{lane.name}</h3>
                )}
                <span className={styles.note}>
                  {lane.tickets.filter(work.isDone).length} of{" "}
                  {lane.tickets.length} done
                </span>
              </header>
            )}
            {!lane.isClosed && (
              <div
                className={styles.cells}
                data-alone={by === "none" || undefined}
              >
                {lane.targets.map((target, place) => {
                  const column = columns[place];
                  const shown = target.tickets.slice(0, more.shown(target.id));
                  return (
                    <div
                      key={target.id}
                      data-target={target.id}
                      className={styles.cell}
                    >
                      <ul aria-label={column.name} className={styles.cards}>
                        {shown.map((ticket) => (
                          <li key={ticket.id}>
                            <TicketCard
                              work={work}
                              ticket={ticket}
                              today={today}
                              isOpen={ticket.id === openId}
                              showsEpic={by !== "epic"}
                              pulls={pulls}
                              handlers={handlers(ticket, target)}
                            />
                          </li>
                        ))}
                      </ul>
                      {more.button(target)}
                      {by === "none" && (
                        <NewLine
                          label="Add an item"
                          placeholder="What needs doing? Return adds it"
                          maxLength={MOST_TITLE}
                          isOpen={addingTo === target.id}
                          onOpenChange={(isOpen) =>
                            setAddingTo((id) =>
                              isOpen
                                ? target.id
                                : id === target.id
                                  ? undefined
                                  : id,
                            )
                          }
                          onAdd={(title) =>
                            onCreate(title, [
                              { name: "column", value: column.id },
                              ...(tracker.details.usesSprints && running
                                ? [
                                    {
                                      name: "sprint",
                                      value: running.id,
                                    } as const,
                                  ]
                                : []),
                            ])
                          }
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ))}
      </div>
      {over}
    </div>
  );
}

/** The narrowest a column gets before the board scrolls, in pixels. */
const LEAST_COLUMN = 160;
