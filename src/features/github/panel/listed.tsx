import { Banner } from "../../../components/controls";
import { usePullRequests } from "../../../records/pull-request";
import { errorWords, momentWords } from "../../../records/words";
import styles from "../github.module.css";
import { GitHubProblem } from "../problem";
import { PullRequestList } from "./pull-request-list";
import type { PullRequestPanelProps } from "./pull-request-panel";

export function Listed({
  codebase,
  openNumber,
  onOpen,
  onTerminal,
  now,
}: Pick<
  PullRequestPanelProps,
  "codebase" | "openNumber" | "onOpen" | "onTerminal" | "now"
>) {
  const { data, error, dataUpdatedAt, refetch, isPending } =
    usePullRequests(codebase);
  const read = data && momentWords(new Date(dataUpdatedAt).toISOString(), now);
  const again = () => void refetch();
  return (
    <>
      {error &&
        (data ? (
          // What was read last still helps.
          <div className={styles.problem}>
            <Banner onRetry={again}>
              {`${errorWords(error)} You see the pull requests as they were at ${read}.`}
            </Banner>
          </div>
        ) : (
          <GitHubProblem
            error={error}
            onAgain={again}
            onTerminal={onTerminal}
          />
        ))}
      <p role="status" className={styles.note}>
        {isPending && "Asking GitHub…"}
      </p>
      {data && (
        <PullRequestList list={data} openNumber={openNumber} onOpen={onOpen} />
      )}
      {data?.isCut && (
        <p className={styles.note}>
          There are more than these. The menu above opens all of them on GitHub.
        </p>
      )}
      {data && !error && <p className={styles.note}>Read at {read}</p>}
    </>
  );
}
