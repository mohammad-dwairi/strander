import { Banner } from "../../components/Banner";
import { Button } from "../../components/Button";
import { Markdown } from "../../components/markdown/Markdown";
import type { Activity } from "../../ipc/types/Activity";
import { useWorkspaceName } from "../workspaces/queries";
import { errorWords, sentenceMoment } from "../words";
import { didWords, titleOf } from "./activityWords";
import { changedParts, type Row } from "./changedParts";
import styles from "./ChangePage.module.css";
import { useChangedText, useUndoChange } from "./queries";

export interface ChangePageProps {
  readonly workspaceId: string;
  readonly activity: Activity;
  readonly now: Date;
  /** Opens what was changed. */
  readonly onOpen: () => void;
}

/** What one change did to a text: each part that it changed, before and after it. */
export function ChangePage({
  workspaceId,
  activity,
  now,
  onOpen,
}: ChangePageProps) {
  const { id, app, at, place, undoneBy } = activity;
  const change = { workspaceId, id };
  const { data, error, refetch } = useChangedText(change);
  const workspaceName = useWorkspaceName(workspaceId);
  const undoing = useUndoChange();
  const did = didWords(activity);
  const parts = data && changedParts(data.states);
  return (
    <article className={styles.page}>
      <header className={styles.header}>
        <div className={styles.words}>
          <h1 className={styles.title}>{titleOf(place, workspaceName)}</h1>
          <p className={styles.about}>
            {[
              undoneBy === null ? (app ?? "You") : "Undone",
              did,
              sentenceMoment(at, now),
            ].join(" · ")}
          </p>
        </div>
        <Button onPress={onOpen}>Open it</Button>
        <Button
          isPending={undoing.isPending}
          onPress={() => undoing.mutate({ workspaceId, id: undoneBy ?? id })}
        >
          {undoneBy === null ? "Undo" : "Redo"}
        </Button>
      </header>
      {undoing.error && <Banner>{errorWords(undoing.error)}</Banner>}
      {error && (
        <Banner onRetry={() => void refetch()}>{errorWords(error)}</Banner>
      )}
      {parts?.length === 0 && (
        <p className={styles.nothing}>
          No words were changed, only where things are or how they look.
        </p>
      )}
      {parts?.map(({ name, isNumbered, before, after }) => (
        <section key={name} className={styles.part}>
          <h2 className={styles.name}>{name}</h2>
          <div className={styles.states}>
            <Rows
              title="Before"
              word="Removed"
              rows={before}
              isNumbered={isNumbered}
            />
            <Rows
              title="After"
              word="Added"
              rows={after}
              isNumbered={isNumbered}
            />
          </div>
        </section>
      ))}
    </article>
  );
}

function Rows({
  title,
  word,
  rows,
  isNumbered,
}: {
  readonly title: string;
  /** What is said of a row that the other state is without. */
  readonly word: "Added" | "Removed";
  readonly rows: readonly Row[];
  readonly isNumbered: boolean;
}) {
  return (
    <section aria-label={title}>
      <h3 className={styles.state}>{title}</h3>
      {rows.length === 0 ? (
        <p className={styles.nothing}>Nothing was written here.</p>
      ) : (
        <ol className={styles.rows}>
          {rows.map(({ text, isChanged }, at) => (
            <li
              key={at}
              className={styles.row}
              data-change={isChanged ? word.toLowerCase() : undefined}
            >
              {isNumbered && (
                <span aria-hidden className={styles.number}>
                  {at + 1}
                </span>
              )}
              <div className={`selectable ${styles.text}`}>
                <Markdown text={text} level={3} />
              </div>
              {isChanged && <span className={styles.word}>{word}</span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
