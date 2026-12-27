import { useState } from "react";
import { Button } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { Markdown } from "../../components/markdown/Markdown";
import type { Check } from "../../ipc/types/Check";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { PullRequestRead } from "../../ipc/types/PullRequestRead";
import type { Review } from "../../ipc/types/Review";
import { sentenceMoment } from "../words";
import styles from "./GitHub.module.css";
import type { OpenComment } from "./places";
import { CommentForm, OneRemark, OwnComment } from "./Remarks";
import { checksWords, checkWords, type Said, stateWords } from "./words";

export interface PullRequestOverviewProps extends ReviewProps {
  readonly codebase: CodebaseOfProject;
  readonly pull: PullRequestRead;
  readonly now: Date;
  /** Shows what was changed in a file. */
  readonly onOpenFile: (path: string) => void;
}

export interface ReviewProps {
  /** What the person did not send yet. */
  readonly review?: Review;
  /** The comments that they write right now. */
  readonly writing: readonly OpenComment[];
  readonly onWrite: (comment: OpenComment) => void;
  readonly onStop: (id: string) => void;
}

/** What a pull request is for, what stands in its way, and what was said about it. */
export function PullRequestOverview({
  codebase,
  pull,
  review,
  writing,
  onWrite,
  onStop,
  now,
  onOpenFile,
}: PullRequestOverviewProps) {
  return (
    <div className={styles.scroll}>
      <div className={styles.column}>
        <header>
          <h1 className={styles.heading}>{pull.title}</h1>
          <p className={styles.quiet}>
            #{pull.number} by {pull.author}, opened{" "}
            {sentenceMoment(pull.createdAt, now)}. <code>{pull.from}</code> into{" "}
            <code>{pull.into}</code>, +{pull.additions} −{pull.deletions}
          </p>
        </header>
        <ul aria-label="State" className={styles.states}>
          {stateWords(pull).map((said) => (
            <li key={said.words}>
              <State said={said} />
            </li>
          ))}
          <Checks checks={pull.checks} />
        </ul>
        <section aria-labelledby="pull-request-text">
          <h2 id="pull-request-text" className={styles.section}>
            Description
          </h2>
          {pull.text.trim() ? (
            <Markdown text={pull.text} level={3} />
          ) : (
            <p className={styles.quiet}>It has no description.</p>
          )}
        </section>
        {review && review.comments.length > 0 && (
          <section aria-labelledby="pull-request-review">
            <h2 id="pull-request-review" className={styles.section}>
              Your review
            </h2>
            <p className={styles.quiet}>Only you see this until you send it.</p>
            <ol className={styles.talk}>
              {review.comments.map((comment) => {
                const { id } = comment;
                const open = writing.find((one) => one.id === id);
                return (
                  <li key={id}>
                    {open ? (
                      <CommentForm
                        codebase={codebase}
                        number={pull.number}
                        open={open}
                        onChange={onWrite}
                        onClose={() => onStop(id)}
                      />
                    ) : (
                      <OwnComment
                        codebase={codebase}
                        number={pull.number}
                        comment={comment}
                        isOlder={comment.commit !== pull.head}
                        onEdit={onWrite}
                        onOpenFile={onOpenFile}
                      />
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        )}
        <section aria-labelledby="pull-request-talk">
          <h2 id="pull-request-talk" className={styles.section}>
            Conversation
          </h2>
          {pull.remarks.length === 0 && (
            <p className={styles.quiet}>Nobody has said anything yet.</p>
          )}
          <ol className={styles.talk}>
            {pull.remarks.map((remark, at) => (
              <li key={`${remark.at} ${at}`}>
                <OneRemark remark={remark} now={now} onOpenFile={onOpenFile} />
              </li>
            ))}
          </ol>
        </section>
        {pull.isCut && (
          <p className={styles.quiet}>
            GitHub has more checks, commits or comments of this pull request
            than there are here. Open it on GitHub to see all of them.
          </p>
        )}
      </div>
    </div>
  );
}

function State({ said: { tone, icon, words } }: { readonly said: Said }) {
  return (
    <span className={styles.said} data-tone={tone}>
      <Icon name={icon} />
      {words}
    </span>
  );
}

/** What the checks come to. The ones that ask for something are in sight, and the others once the person wants them. */
function Checks({ checks }: { readonly checks: readonly Check[] }) {
  const [isOpen, setOpen] = useState(false);
  const all = checksWords(checks);
  if (!all) return null;
  const shown = isOpen
    ? checks
    : checks.filter(({ state }) => state === "failed" || state === "running");
  return (
    <li>
      <div className={styles.checks}>
        <State said={all} />
        {(isOpen || shown.length < checks.length) && (
          <Button kind="quiet" onPress={() => setOpen(!isOpen)}>
            {isOpen ? "Show fewer" : "Show all checks"}
          </Button>
        )}
      </div>
      {shown.length > 0 && (
        <ul aria-label="Checks" className={styles.checkList}>
          {shown.map(({ name, state }, at) => (
            <li key={`${name} ${at}`}>
              <State said={{ ...checkWords[state], words: name }} />
              <span className={styles.quiet}>{checkWords[state].words}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
