import { useState } from "react";
import { Button } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { Markdown } from "../../components/markdown/Markdown";
import type { Check } from "../../ipc/types/Check";
import type { PullRequestRead } from "../../ipc/types/PullRequestRead";
import type { Remark } from "../../ipc/types/Remark";
import { nameOf } from "../code/places";
import { sentenceMoment } from "../words";
import styles from "./GitHub.module.css";
import {
  checksWords,
  checkWords,
  remarkWords,
  type Said,
  stateWords,
} from "./words";

export interface PullRequestOverviewProps {
  readonly pull: PullRequestRead;
  readonly now: Date;
  /** Shows what was changed in a file. */
  readonly onOpenFile: (path: string) => void;
}

/** What a pull request is for, what stands in its way, and what was said about it. */
export function PullRequestOverview({
  pull,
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

function OneRemark({
  remark,
  now,
  onOpenFile,
}: {
  readonly remark: Remark;
  readonly now: Date;
  readonly onOpenFile: (path: string) => void;
}) {
  const { kind, author, at, text, path, line, replies } = remark;
  return (
    <div className={styles.remark}>
      <p className={styles.who}>
        <strong>{author}</strong> {remarkWords[kind]}{" "}
        {kind === "onFile" &&
          (path ? (
            <Button kind="quiet" onPress={() => onOpenFile(path)}>
              {`${nameOf(path)}${line === null ? "" : `, line ${line}`}`}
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
