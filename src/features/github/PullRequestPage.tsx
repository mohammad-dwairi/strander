import { type ReactNode, useState } from "react";
import { ToggleButton, ToggleButtonGroup } from "react-aria-components";
import { Banner } from "../../components/Banner";
import { Button, IconButton } from "../../components/Button";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { PullRequestRead } from "../../ipc/types/PullRequestRead";
import { shortHash } from "../git/history";
import { errorWords, exactMoment, momentWords } from "../words";
import styles from "./GitHub.module.css";
import { GitHubProblem } from "./GitHubProblem";
import type { PullRequestView } from "./places";
import { PullRequestFiles } from "./PullRequestFiles";
import { type ReviewProps, PullRequestOverview } from "./PullRequestOverview";
import { useOpenOnGitHub, usePullRequest, useReview } from "./queries";
import { SendReview } from "./SendReview";

export interface PullRequestPageProps {
  readonly codebase: CodebaseOfProject;
  readonly number: number;
  readonly view: PullRequestView;
  readonly onView: (view: PullRequestView) => void;
  readonly onTerminal: () => void;
  /** The items of trackers that it is linked to. */
  readonly linked?: ReactNode;
  readonly now: Date;
}

/** A pull request: what it says and what is said of it, its commits, and the files that it changes. */
export function PullRequestPage({
  codebase,
  number,
  view,
  onView,
  onTerminal,
  linked,
  now,
}: PullRequestPageProps) {
  const { data, error, refetch, isFetching } = usePullRequest(codebase, number);
  const page = useOpenOnGitHub(codebase);
  const { data: review, error: reviewError } = useReview(codebase, number);
  const [isSending, setSending] = useState(false);
  const writing = view.writing ?? [];
  const others = (id: string) => writing.filter((one) => one.id !== id);
  const own: ReviewProps = {
    review,
    writing,
    onWrite: (comment) =>
      onView({
        ...view,
        writing: writing.some(({ id }) => id === comment.id)
          ? writing.map((one) => (one.id === comment.id ? comment : one))
          : [...writing, comment],
      }),
    onStop: (id) => onView({ ...view, writing: others(id) }),
  };
  const notSent = review?.comments.length ?? 0;
  const again = () => void refetch();
  return (
    <article aria-label={`Pull request #${number}`} className={styles.page}>
      <div className={styles.bar}>
        <ToggleButtonGroup
          aria-label="Part of the pull request"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[view.part]}
          onSelectionChange={([part]) =>
            onView({ ...view, part: part as PullRequestView["part"] })
          }
          className={styles.parts}
        >
          <ToggleButton id="overview" className={styles.part}>
            Overview
          </ToggleButton>
          <ToggleButton id="commits" className={styles.part}>
            Commits
          </ToggleButton>
          <ToggleButton id="files" className={styles.part}>
            Files
            {data && <span className={styles.count}>{data.fileCount}</span>}
          </ToggleButton>
        </ToggleButtonGroup>
        <p role="status" className={styles.doing}>
          {!data && !error && "Asking GitHub…"}
          {notSent > 0 &&
            (notSent === 1
              ? "1 comment not sent"
              : `${notSent} comments not sent`)}
        </p>
        {data?.state === "open" && review && (
          <Button kind="primary" onPress={() => setSending(true)}>
            Send review…
          </Button>
        )}
        <IconButton
          icon="fetch"
          label="Refresh"
          isDisabled={isFetching}
          onPress={again}
        />
        <IconButton
          icon="open"
          label="Open on GitHub"
          onPress={() => page.mutate(number)}
        />
      </div>
      {[page.error, reviewError].map(
        (error, index) =>
          error && (
            <div key={index} className={styles.problem}>
              <Banner>{errorWords(error)}</Banner>
            </div>
          ),
      )}
      {error &&
        (data ? (
          <div className={styles.problem}>
            <Banner onRetry={again}>
              {`${errorWords(error)} You see what was read last.`}
            </Banner>
          </div>
        ) : (
          <div className={styles.column}>
            <GitHubProblem
              error={error}
              onAgain={again}
              onTerminal={onTerminal}
            />
          </div>
        ))}
      {data && view.part === "overview" && (
        <PullRequestOverview
          {...own}
          codebase={codebase}
          pull={data}
          now={now}
          linked={linked}
          onOpenFile={(path) => onView({ ...view, part: "files", path })}
        />
      )}
      {data && view.part === "commits" && <Commits pull={data} now={now} />}
      {data && view.part === "files" && (
        <PullRequestFiles
          codebase={codebase}
          pull={data}
          {...own}
          now={now}
          path={view.path}
          onPath={(path) => onView({ ...view, part: "files", path })}
        />
      )}
      {isSending && data && review && (
        <SendReview
          codebase={codebase}
          pull={data}
          review={review}
          onClose={() => setSending(false)}
        />
      )}
    </article>
  );
}

function Commits({
  pull: { commits },
  now,
}: {
  readonly pull: PullRequestRead;
  readonly now: Date;
}) {
  return (
    <div className={styles.scroll}>
      <ol aria-label="Commits" className={styles.commits}>
        {commits.map(({ id, subject, author, authoredAt }) => (
          <li key={id}>
            <span className={styles.subject}>{subject}</span>
            <span className={styles.quiet}>{author}</span>
            <time dateTime={authoredAt} title={exactMoment(authoredAt)}>
              {momentWords(authoredAt, now)}
            </time>
            <code>{shortHash(id)}</code>
          </li>
        ))}
      </ol>
    </div>
  );
}
