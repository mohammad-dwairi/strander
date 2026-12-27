import { useState } from "react";
import { Banner } from "../../components/Banner";
import { Button } from "../../components/Button";
import { Buttons } from "../../components/Buttons";
import { Dialog } from "../../components/Dialog";
import { TextArea } from "../../components/Fields";
import { Markdown } from "../../components/markdown/Markdown";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { Remark } from "../../ipc/types/Remark";
import type { ReviewComment } from "../../ipc/types/ReviewComment";
import { nameOf } from "../code/places";
import { errorWords, sentenceMoment } from "../words";
import styles from "./GitHub.module.css";
import type { OpenComment } from "./places";
import { useWriteReview } from "./queries";
import { linesWords, remarkWords } from "./words";

/** The most letters of a comment and of a summary. */
export const MOST_LETTERS = 20_000;

/** Something that somebody said, with what others answered. */
export function OneRemark({
  remark,
  now,
  onOpenFile,
}: {
  readonly remark: Remark;
  readonly now: Date;
  /** Shows what was changed in a file. Nothing where that is on screen already. */
  readonly onOpenFile?: (path: string) => void;
}) {
  const { kind, author, at, text, path, line, replies } = remark;
  const place =
    path && `${nameOf(path)}${line === null ? "" : `, line ${line}`}`;
  return (
    <div className={styles.remark}>
      <p className={styles.who}>
        <strong>{author}</strong>{" "}
        {kind === "onFile" && !onOpenFile ? "commented" : remarkWords[kind]}{" "}
        {kind === "onFile" &&
          onOpenFile &&
          (path && place ? (
            <Button kind="quiet" onPress={() => onOpenFile(path)}>
              {place}
            </Button>
          ) : (
            "a file"
          ))}{" "}
        {sentenceMoment(at, now)}
        {remark.isResolved && <span className={styles.mark}>Resolved</span>}
        {remark.isOutdated && <span className={styles.mark}>Outdated</span>}
      </p>
      {text.trim() && <Markdown text={text} level={3} />}
      {replies.length > 0 && (
        <ol className={styles.replies}>
          {replies.map((reply, index) => (
            <li key={`${reply.at} ${index}`}>
              <p className={styles.who}>
                <strong>{reply.author}</strong> answered{" "}
                {sentenceMoment(reply.at, now)}
              </p>
              <Markdown text={reply.text} level={3} />
            </li>
          ))}
        </ol>
      )}
      {remark.isCut && (
        <p className={styles.quiet}>There are more answers on GitHub.</p>
      )}
    </div>
  );
}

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

export interface CommentFormProps {
  readonly codebase: CodebaseOfProject;
  readonly number: number;
  readonly open: OpenComment;
  readonly onChange: (comment: OpenComment) => void;
  /** Called once it is kept, and when the person leaves it. */
  readonly onClose: () => void;
}

/** Where a comment is written. It goes into the review, and nowhere else. */
export function CommentForm({
  codebase,
  number,
  open,
  onChange,
  onClose,
}: CommentFormProps) {
  const { keep } = useWriteReview(codebase, number);
  // The keys go on where they were before.
  const [origin] = useState(() => document.activeElement);
  const close = () => {
    onClose();
    if (origin instanceof HTMLElement) origin.focus({ preventScroll: true });
  };
  const isNew = open.revision === undefined;
  const isBlank = !open.text.trim();
  const add = () => {
    if (!isBlank && !keep.isPending) keep.mutate(open, { onSuccess: close });
  };
  return (
    <div
      className={styles.remark}
      data-is-own
      onKeyDown={(event) => {
        if (event.key === "Escape" && isBlank) close();
        if (event.key === "Enter" && event.metaKey) add();
      }}
    >
      <TextArea
        label={`Comment on ${linesWords(open.spot)}`}
        value={open.text}
        onChange={(text) => onChange({ ...open, text })}
        maxLength={MOST_LETTERS}
        rows={3}
        autoFocus
      />
      {keep.error && <Banner>{errorWords(keep.error)}</Banner>}
      <Buttons>
        <Button onPress={close}>Cancel</Button>
        <Button isDisabled={isBlank} isPending={keep.isPending} onPress={add}>
          {isNew ? "Add to review" : "Save comment"}
        </Button>
      </Buttons>
    </div>
  );
}
