import { type ReactNode, useState, useSyncExternalStore } from "react";
import { Button as RowButton, Checkbox } from "react-aria-components";
import { v7 as newId } from "uuid";
import { Banner } from "../../components/Banner";
import { Button, IconButton } from "../../components/Button";
import { Buttons } from "../../components/Buttons";
import { Dialog } from "../../components/Dialog";
import { Editor } from "../../components/editor/Editor";
import { Icon } from "../../components/Icon";
import { Markdown } from "../../components/markdown/Markdown";
import { MenuItem, MoreMenu } from "../../components/Menu";
import { WritingField } from "../../components/WritingField";
import type { Comment } from "../../ipc/types/Comment";
import type { Criterion } from "../../ipc/types/Criterion";
import type { TicketSummary } from "../../ipc/types/TicketSummary";
import type { TrackerAt } from "../../ipc/types/TrackerAt";
import { errorWords, momentWords } from "../words";
import { Attachments } from "./Attachments";
import { KindMark, StateWord } from "./Marks";
import { NewLine } from "./NewLine";
import { type TicketTask, useTicketTask } from "./queries";
import styles from "./TicketBody.module.css";
import type { TicketWritings } from "./ticketWritings";
import { useTicketWriting } from "./useTicketWriting";
import type { Work } from "./work";

/** The most signs that the core takes for a title, for a criterion and for a comment. */
export const MOST_TITLE = 200;
const MOST_CRITERION = 500;
const MOST_COMMENT = 20_000;

export interface TicketBodyProps {
  readonly tracker: TrackerAt;
  readonly work: Work;
  readonly summary: TicketSummary;
  readonly writings: TicketWritings;
  readonly now: Date;
  /** Whether it stands beside a board, where there is less room, with its properties between its texts. */
  readonly isBeside?: boolean;
  readonly children?: ReactNode;
  readonly onOpen: (id: string) => void;
}

/** What a ticket says: its title and its description, what makes it done, its parts, and what was said about it. */
export function TicketBody({
  tracker,
  work,
  summary,
  writings,
  now,
  isBeside = false,
  children,
  onOpen,
}: TicketBodyProps) {
  const { id, kind } = summary;
  const { ticket, writing, failure, onRetry } = useTicketWriting(
    tracker,
    id,
    writings,
  );
  const task = useTicketTask(tracker);
  /** Does something, and says whether it could. */
  const run = (what: TicketTask, of = id) =>
    task.mutateAsync({ id: of, ...what }).then(
      () => true,
      () => false,
    );
  const parts = work.partsOf(summary);

  return (
    <div className={styles.body} data-beside={isBeside || undefined}>
      {failure && <Banner onRetry={onRetry}>{errorWords(failure)}</Banner>}
      {writing && (
        <>
          <div
            role="heading"
            aria-level={isBeside ? 3 : 1}
            aria-label={writing.draft.title.trim() || "No title"}
            className={styles.title}
          >
            <WritingField
              label="Title"
              isLine
              value={writing.draft.title}
              onChange={(title) => writings.change(id, { title })}
              maxLength={MOST_TITLE}
              placeholder="Title"
            />
          </div>
          {!writing.draft.title.trim() && (
            <p role="status" className={styles.nothing}>
              It keeps its last title until you give it another.
            </p>
          )}
          <div className={styles.description}>
            <Editor
              label="Description"
              text={writing.draft.description}
              onChange={(description) => writings.change(id, { description })}
              level={3}
              placeholder="Describe it"
              maxLength={100_000}
              isInCard={isBeside}
            />
          </div>
        </>
      )}
      {children}
      {task.error && <Banner>{errorWords(task.error)}</Banner>}
      {ticket && kind !== "epic" && (
        <Criteria criteria={ticket.criteria} onTask={run} />
      )}
      {kind === "epic" && (
        <section aria-label="Items">
          <Heading note={parts.length > 0 ? doneOf(work, parts) : undefined}>
            Items
          </Heading>
          {parts.length === 0 && (
            <p className={styles.nothing}>
              Nothing is in this epic yet. An item names its epic among its
              properties.
            </p>
          )}
          <ul className={styles.items}>
            {parts.map((part) => (
              <li key={part.id}>
                <RowButton
                  className={styles.item}
                  onPress={() => onOpen(part.id)}
                >
                  <KindMark kind={part.kind} />
                  <span className={styles.key}>{work.keyOf(part)}</span>
                  <span className={styles.name}>{part.title}</span>
                  <StateWord {...work.columnOf(part)} />
                </RowButton>
              </li>
            ))}
          </ul>
        </section>
      )}
      {kind !== "epic" && kind !== "subtask" && (
        <Subtasks
          work={work}
          parts={parts}
          onOpen={onOpen}
          onDone={(part, isDone) =>
            run(
              {
                do: "arrange",
                properties: [
                  {
                    name: "column",
                    value: work.columnFor(isDone ? "done" : "to-do").id,
                  },
                ],
              },
              part.id,
            )
          }
          onAdd={(title) =>
            run(
              { do: "create", start: { kind: "subtask", title, partOf: id } },
              newId(),
            )
          }
        />
      )}
      {ticket && (
        <section aria-label="Attachments">
          <Heading>Attachments</Heading>
          <Attachments
            tracker={tracker}
            ticketId={id}
            attachments={ticket.attachments}
          />
        </section>
      )}
      {ticket && (
        <Comments
          id={id}
          comments={ticket.comments}
          writings={writings}
          now={now}
          isSending={task.isPending}
          onTask={run}
        />
      )}
    </div>
  );
}

const doneOf = ({ isDone }: Work, tickets: readonly TicketSummary[]) =>
  `${tickets.filter(isDone).length} of ${tickets.length} done`;

function Heading({
  children,
  note,
}: {
  readonly children: string;
  readonly note?: string;
}) {
  return (
    <h2 className={styles.heading}>
      {children}
      {note && <span className={styles.note}>{note}</span>}
    </h2>
  );
}

type Run = (task: TicketTask) => Promise<boolean>;

/** What has to be true before a ticket is done, each with a box to tick. */
function Criteria({
  criteria,
  onTask,
}: {
  readonly criteria: readonly Criterion[];
  readonly onTask: Run;
}) {
  const [isAdding, setAdding] = useState(false);
  const met = criteria.filter(({ isDone }) => isDone).length;
  return (
    <section aria-label="Acceptance criteria">
      <Heading
        note={criteria.length > 0 ? `${met} of ${criteria.length}` : undefined}
      >
        Acceptance criteria
      </Heading>
      <ul className={styles.lines}>
        {criteria.map(({ id, text, isDone }) => (
          <li key={id} className={styles.line} data-done={isDone || undefined}>
            <Check
              label={text}
              isSelected={isDone}
              onChange={(isDone) =>
                void onTask({
                  do: "change-criterion",
                  criterionId: id,
                  text,
                  isDone,
                })
              }
            />
            <LineText
              label="Criterion"
              text={text}
              maxLength={MOST_CRITERION}
              onKeep={(text) =>
                onTask({
                  do: "change-criterion",
                  criterionId: id,
                  text,
                  isDone,
                })
              }
            />
            <span className={styles.remove}>
              <IconButton
                icon="close"
                label="Remove criterion"
                onPress={() =>
                  void onTask({ do: "delete-criterion", criterionId: id })
                }
              />
            </span>
          </li>
        ))}
      </ul>
      <NewLine
        label="Add a criterion"
        placeholder="What has to be true?"
        maxLength={MOST_CRITERION}
        isOpen={isAdding}
        onOpenChange={setAdding}
        onAdd={(text) =>
          onTask({ do: "add-criterion", criterionId: newId(), text })
        }
      />
    </section>
  );
}

/** A line to write where it is read. It is kept when the person goes on, and one that is cleared stays as it was. */
function LineText({
  label,
  text,
  maxLength,
  onKeep,
}: {
  readonly label: string;
  readonly text: string;
  readonly maxLength: number;
  readonly onKeep: (text: string) => Promise<boolean>;
}) {
  /** What is typed, or nothing while it is what the core has. */
  const [typed, setTyped] = useState<string>();
  const keep = async () => {
    const line = typed?.trim();
    if (!line || line === text || (await onKeep(line))) setTyped(undefined);
  };
  return (
    <div className={styles.text} onBlur={() => void keep()}>
      <WritingField
        label={label}
        isLine
        value={typed ?? text}
        onChange={setTyped}
        maxLength={maxLength}
        onKeyDown={({ key, nativeEvent, currentTarget }) => {
          if (key === "Enter" && !nativeEvent.isComposing) currentTarget.blur();
        }}
      />
    </div>
  );
}

/** The parts of a ticket, which have a key each. A tick puts one into the column for what is done. */
function Subtasks({
  work,
  parts,
  onOpen,
  onDone,
  onAdd,
}: {
  readonly work: Work;
  readonly parts: readonly TicketSummary[];
  readonly onOpen: (id: string) => void;
  readonly onDone: (part: TicketSummary, isDone: boolean) => Promise<boolean>;
  readonly onAdd: (title: string) => Promise<boolean>;
}) {
  const [isAdding, setAdding] = useState(false);
  return (
    <section aria-label="Subtasks">
      <Heading note={parts.length > 0 ? doneOf(work, parts) : undefined}>
        Subtasks
      </Heading>
      <ul className={styles.lines}>
        {parts.map((part) => {
          const isDone = work.isDone(part);
          const column = work.columnOf(part);
          return (
            <li
              key={part.id}
              className={styles.line}
              data-done={isDone || undefined}
            >
              <Check
                label={part.title}
                isSelected={isDone}
                onChange={(isDone) => void onDone(part, isDone)}
              />
              <RowButton
                className={styles.part}
                onPress={() => onOpen(part.id)}
              >
                <span className={styles.key}>{work.keyOf(part)}</span>
                <span className={styles.name}>{part.title}</span>
                {column.meaning === "doing" && <StateWord {...column} />}
              </RowButton>
            </li>
          );
        })}
      </ul>
      <NewLine
        label="Add a subtask"
        placeholder="What is a part of it?"
        maxLength={MOST_TITLE}
        isOpen={isAdding}
        onOpenChange={setAdding}
        onAdd={onAdd}
      />
    </section>
  );
}

function Check({
  label,
  ...props
}: {
  readonly label: string;
  readonly isSelected: boolean;
  readonly onChange: (isSelected: boolean) => void;
}) {
  return (
    <Checkbox {...props} aria-label={label} className={styles.check}>
      <span className={styles.box}>
        <Icon name="check" />
      </span>
    </Checkbox>
  );
}

/** What was said about a ticket, the oldest first, and room to say more. */
function Comments({
  id,
  comments,
  writings,
  now,
  isSending,
  onTask,
}: {
  readonly id: string;
  readonly comments: readonly Comment[];
  readonly writings: TicketWritings;
  readonly now: Date;
  readonly isSending: boolean;
  readonly onTask: Run;
}) {
  // What is typed and not sent is there again when the person comes back.
  const typed =
    useSyncExternalStore(writings.subscribe, writings.comments).get(id) ?? "";
  const [editing, setEditing] = useState<{ id: string; text: string }>();
  const [deleted, setDeleted] = useState<Comment>();
  const send = async () => {
    const text = typed.trim();
    if (!text || isSending) return;
    if (await onTask({ do: "add-comment", commentId: newId(), text }))
      writings.comment(id, "");
  };
  const keep = async ({ id, revision }: Comment) => {
    const text = editing?.text.trim();
    if (!text || isSending) return;
    if (await onTask({ do: "change-comment", commentId: id, revision, text }))
      setEditing(undefined);
  };
  return (
    <section aria-label="Comments">
      <Heading>Comments</Heading>
      <ul className={styles.comments}>
        {comments.map((comment) => {
          const isEditing = editing?.id === comment.id;
          const isChanged = comment.updatedAt !== comment.createdAt;
          return (
            <li key={comment.id} className={styles.comment}>
              <header className={styles.when}>
                <span>
                  {comment.authorApp && `${comment.authorApp} · `}
                  {momentWords(comment.createdAt, now)}
                  {isChanged && ", edited"}
                </span>
                <MoreMenu>
                  <MenuItem
                    icon={<Icon name="pencil" />}
                    name="Edit"
                    onAction={() =>
                      setEditing({ id: comment.id, text: comment.text })
                    }
                  />
                  <MenuItem
                    icon={<Icon name="trash" />}
                    name="Delete…"
                    onAction={() => setDeleted(comment)}
                  />
                </MoreMenu>
              </header>
              {isEditing ? (
                <CommentField
                  label="Edit the comment"
                  text={editing.text}
                  onChange={(text) => setEditing({ ...editing, text })}
                  autoFocus
                  onSend={() => void keep(comment)}
                >
                  <Button onPress={() => setEditing(undefined)}>Cancel</Button>
                  <Button
                    kind="primary"
                    isDisabled={!editing.text.trim()}
                    onPress={() => void keep(comment)}
                  >
                    Save
                  </Button>
                </CommentField>
              ) : (
                <div className="selectable">
                  <Markdown text={comment.text} level={3} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <CommentField
        label="Write a comment"
        text={typed}
        onChange={(text) => writings.comment(id, text)}
        onSend={() => void send()}
      >
        {typed.trim() && <Button onPress={() => void send()}>Comment</Button>}
      </CommentField>
      {deleted && (
        <Dialog
          title="Delete this comment?"
          action="Delete comment"
          kind="danger"
          isPending={isSending}
          onSubmit={() => {
            const { id, revision } = deleted;
            void onTask({ do: "delete-comment", commentId: id, revision }).then(
              () => setDeleted(undefined),
            );
          }}
          onClose={() => setDeleted(undefined)}
        >
          <p>The comment is deleted. This can’t be undone.</p>
        </Dialog>
      )}
    </section>
  );
}

function CommentField({
  label,
  text,
  onChange,
  autoFocus,
  onSend,
  children,
}: {
  readonly label: string;
  readonly text: string;
  readonly onChange: (text: string) => void;
  readonly autoFocus?: boolean;
  /** ⌘Return sends it, as Return starts a line. */
  readonly onSend: () => void;
  readonly children: ReactNode;
}) {
  return (
    <div className={styles.saying}>
      <div className={styles.field}>
        <WritingField
          label={label}
          value={text}
          onChange={onChange}
          maxLength={MOST_COMMENT}
          placeholder={label}
          autoFocus={autoFocus}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey))
              return;
            event.preventDefault();
            onSend();
          }}
        />
      </div>
      {children && <Buttons>{children}</Buttons>}
    </div>
  );
}
