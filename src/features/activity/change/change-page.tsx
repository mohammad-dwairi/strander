import { Banner, Button } from "../../../components/controls";
import type { Activity } from "../../../ipc/types/activity";
import {
  changedParts,
  didWords,
  titleOf,
  useChangedText,
  useUndoChange,
} from "../../../records/activity";
import { errorWords, sentenceMoment } from "../../../records/words";
import { useWorkspaceName } from "../../../records/workspace";
import styles from "./change-page.module.css";
import { Rows } from "./rows";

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
