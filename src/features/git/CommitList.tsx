import { type UIEvent, useMemo } from "react";
import {
  Input,
  ListBox,
  ListBoxItem,
  ListLayout,
  SearchField,
  Virtualizer,
} from "react-aria-components";
import { Icon } from "../../components/Icon";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { Commit } from "../../ipc/types/Commit";
import { momentWords } from "../words";
import { GitError } from "./GitProblem";
import styles from "./HistoryPanel.module.css";
import { type HistoryView, useSettled } from "./history";
import { useCommits } from "./queries";

const ROW_HEIGHT = 24;
/** How much is left below what is in sight when the next part is read, in pixels. */
const AHEAD = 1200;
/** How many names of a commit a row has room for. */
const MOST_LABELS = 3;

export interface CommitListProps {
  readonly codebase: CodebaseOfProject;
  readonly view: HistoryView;
  /** The branch that is checked out. */
  readonly current?: string | null;
  readonly now: Date;
  readonly onView: (view: HistoryView) => void;
}

/** The commits of what is chosen, the newest first. More of them are read as the person scrolls. */
export function CommitList({
  codebase,
  view,
  current,
  now,
  onView,
}: CommitListProps) {
  const find = useSettled(view.find.trim(), 250);
  const { data, error, isPending, ...list } = useCommits(
    codebase,
    view.branch ?? null,
    find || null,
  );
  const commits = useMemo(() => {
    // One that came while the parts were read can stand in two of them.
    const all = new Map<string, Commit>();
    for (const part of data?.pages ?? [])
      for (const commit of part.commits) all.set(commit.id, commit);
    return [...all.values()];
  }, [data]);
  const onScroll = ({ target }: UIEvent) => {
    const { scrollHeight, scrollTop, clientHeight } = target as HTMLElement;
    const isNear = scrollHeight - scrollTop - clientHeight < AHEAD;
    if (isNear && list.hasNextPage && !list.isFetching)
      void list.fetchNextPage();
  };
  return (
    <section aria-label="Commits" className={styles.commits}>
      <div className={styles.top}>
        <SearchField
          aria-label="Find a commit"
          value={view.find}
          onChange={(find) => onView({ ...view, find })}
          maxLength={250}
          className={styles.search}
        >
          <Icon name="find" />
          <Input placeholder="Message or hash" className={styles.find} />
        </SearchField>
      </div>
      {error ? (
        <div className={styles.problem}>
          <GitError
            error={error}
            actions={[
              { name: "Try again", onPress: () => void list.refetch() },
            ]}
          />
        </div>
      ) : (
        <div className={styles.rows} onScrollCapture={onScroll}>
          <Virtualizer
            layout={ListLayout}
            layoutOptions={{ rowSize: ROW_HEIGHT }}
          >
            <ListBox
              // Another list begins at its top.
              key={`${view.branch ?? ""} ${find}`}
              aria-label="Commits"
              items={commits}
              dependencies={[now, current]}
              className={styles.list}
              selectionMode="single"
              selectionBehavior="replace"
              disallowEmptySelection
              selectedKeys={view.commit ? [view.commit] : []}
              onSelectionChange={(keys) => {
                const [key] = keys === "all" ? [] : keys;
                if (key !== undefined) onView({ ...view, commit: String(key) });
              }}
              renderEmptyState={() =>
                !isPending && (
                  <p className={styles.note}>
                    {find
                      ? "No commit has this in its message, and no hash starts with it."
                      : "There are no commits yet."}
                  </p>
                )
              }
            >
              {(commit) => (
                <CommitRow commit={commit} current={current} now={now} />
              )}
            </ListBox>
          </Virtualizer>
        </div>
      )}
    </section>
  );
}

function CommitRow({
  commit: { id, subject, labels, author, authoredAt },
  current,
  now,
}: {
  readonly commit: Commit;
  readonly current?: string | null;
  readonly now: Date;
}) {
  const more = labels.length - MOST_LABELS;
  return (
    <ListBoxItem id={id} textValue={subject} className={styles.commit}>
      <span className={styles.subject}>{subject}</span>
      <span className={styles.labels}>
        {labels.slice(0, MOST_LABELS).map(({ kind, name }) => (
          <span
            key={`${kind} ${name}`}
            className={styles.name}
            data-kind={kind}
            data-current={(kind === "branch" && name === current) || undefined}
          >
            {kind === "tag" && <Icon name="bookmark" />}
            <span>{name}</span>
          </span>
        ))}
        {more > 0 && <span className={styles.more}>+{more}</span>}
      </span>
      <span className={styles.author}>{author}</span>
      <span className={styles.time}>
        {authoredAt && momentWords(authoredAt, now)}
      </span>
    </ListBoxItem>
  );
}
