import { useState } from "react";
import { Button, Dialog } from "../../../components/controls";
import { Markdown } from "../../../components/markdown";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import type { ReviewComment } from "../../../ipc/types/review-comment";
import { nameOf } from "../../../records/codebase";
import {
  linesWords,
  type OpenComment,
  useWriteReview,
} from "../../../records/pull-request";
import { errorWords } from "../../../records/words";
import styles from "../github.module.css";

export interface OwnCommentProps {
  readonly codebase: CodebaseOfProject;
  readonly number: number;
  readonly comment: ReviewComment;
  /** Whether the pull request got commits since it was written. */
  readonly isOlder?: boolean;
  readonly onEdit: (comment: OpenComment) => void;
  readonly onOpenFile?: (path: string) => void;
}

/** A comment of the person that is not sent yet. */
export function OwnComment({
  codebase,
  number,
  comment,
  isOlder = false,
  onEdit,
  onOpenFile,
}: OwnCommentProps) {
  const [isAsked, setAsked] = useState(false);
  const { remove } = useWriteReview(codebase, number);
  const { id, revision, text, commit, path, side, from, to, authorApp } =
    comment;
  return (
    <div className={styles.remark} data-is-own>
      <p className={styles.who}>
        <strong>{authorApp ?? "You"}</strong>{" "}
        {onOpenFile ? (
          <>
            on{" "}
            <Button kind="quiet" onPress={() => onOpenFile(path)}>
              {`${nameOf(path)}, ${linesWords(comment)}`}
            </Button>
          </>
        ) : (
          from < to && `on ${linesWords(comment)}`
        )}
        <span className={styles.mark}>Not sent</span>
        {isOlder && <span className={styles.mark}>On an older commit</span>}
      </p>
      <Markdown text={text} level={3} />
      <div className={styles.does}>
        <Button
          kind="quiet"
          onPress={() =>
            onEdit({
              id,
              revision,
              text,
              spot: { commit, path, side, from, to },
            })
          }
        >
          Edit
        </Button>
        <Button kind="quiet" onPress={() => setAsked(true)}>
          Delete…
        </Button>
      </div>
      {isAsked && (
        <Dialog
          title="Delete comment?"
          action="Delete comment"
          kind="danger"
          isPending={remove.isPending}
          problem={remove.error ? errorWords(remove.error) : undefined}
          onSubmit={() =>
            remove.mutate(
              { id, revision },
              { onSuccess: () => setAsked(false) },
            )
          }
          onClose={() => setAsked(false)}
        >
          <p>The comment is deleted from your review. This can’t be undone.</p>
        </Dialog>
      )}
    </div>
  );
}
