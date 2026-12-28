import { Banner } from "../../components/Banner";
import { Button, IconButton } from "../../components/Button";
import { Buttons } from "../../components/Buttons";
import { MenuItem, MoreMenu } from "../../components/Menu";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { GitHubPlace } from "../../ipc/types/GitHubPlace";
import { GitError } from "../git/GitProblem";
import { errorWords, momentWords } from "../words";
import styles from "./GitHub.module.css";
import { GitHubProblem } from "./GitHubProblem";
import { PullRequestList } from "./PullRequestList";
import {
  useAllowPullRequests,
  useGitHubPlace,
  useOpenOnGitHub,
  usePullRequests,
} from "./queries";

export interface PullRequestPanelProps {
  readonly codebase: CodebaseOfProject;
  /** The name of the codebase. */
  readonly name: string;
  /** The repository whose pull requests Strander may read, if any. */
  readonly allowed: string | null;
  /** The number of the pull request on screen. */
  readonly openNumber?: number;
  readonly onOpen: (number: number) => void;
  /** Is told once the person turned it off. */
  readonly onTurnedOff: () => void;
  /** Asks what a new one of the checked-out branch says. */
  readonly onCreate: () => void;
  readonly onTerminal: () => void;
  readonly now: Date;
  readonly onHide: () => void;
}

/** The open pull requests of a codebase, or what lets Strander read them. */
export function PullRequestPanel({
  codebase,
  name,
  allowed,
  openNumber,
  onOpen,
  onTurnedOff,
  onCreate,
  onTerminal,
  now,
  onHide,
}: PullRequestPanelProps) {
  const place = useGitHubPlace(codebase);
  const allow = useAllowPullRequests(codebase);
  const repository = place.data?.repository;
  const isOn = repository != null && repository === allowed;
  return (
    <section aria-label="Pull requests" className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Pull requests</h2>
        {isOn && (
          <Tools
            codebase={codebase}
            name={name}
            onCreate={onCreate}
            onTurnOff={() => allow.mutate(null, { onSuccess: onTurnedOff })}
          />
        )}
        <IconButton icon="minus" label="Hide pull requests" onPress={onHide} />
      </header>
      <p className={styles.place}>
        <span className={styles.codebase}>{name}</span>
        {repository && <span className={styles.repository}>{repository}</span>}
      </p>
      {place.error && (
        <div className={styles.problem}>
          <GitError error={place.error} />
        </div>
      )}
      {allow.error && (
        <div className={styles.problem}>
          <GitError error={allow.error} />
        </div>
      )}
      {place.data !== undefined && !repository && (
        <NotOnGitHub name={name} place={place.data} />
      )}
      {repository && !isOn && (
        <div className={styles.guide}>
          <p>See the pull requests of this repository here.</p>
          <p>
            For this, Strander goes online. It asks github.com alone, about{" "}
            {repository} alone: while this panel, a pull request or a tracker
            with a linked one is on screen, and once after you push.
          </p>
          <p>
            It only reads, until you create a pull request or send a review of
            your own. You can turn this off at any time.
          </p>
          <Buttons>
            <Button
              kind="primary"
              isPending={allow.isPending}
              onPress={() => allow.mutate(repository)}
            >
              {`Turn on for ${name}`}
            </Button>
          </Buttons>
        </div>
      )}
      {isOn && (
        <Listed
          codebase={codebase}
          openNumber={openNumber}
          onOpen={onOpen}
          onTerminal={onTerminal}
          now={now}
        />
      )}
    </section>
  );
}

function Tools({
  codebase,
  name,
  onCreate,
  onTurnOff,
}: {
  readonly codebase: CodebaseOfProject;
  readonly name: string;
  readonly onCreate: () => void;
  readonly onTurnOff: () => void;
}) {
  const { refetch, isFetching } = usePullRequests(codebase);
  const page = useOpenOnGitHub(codebase);
  return (
    <>
      <IconButton icon="plus" label="Create pull request…" onPress={onCreate} />
      <IconButton
        icon="fetch"
        label="Refresh"
        isDisabled={isFetching}
        onPress={() => void refetch()}
      />
      <MoreMenu>
        <MenuItem name="Open on GitHub" onAction={() => page.mutate(null)} />
        <MenuItem name={`Turn off for ${name}`} onAction={onTurnOff} />
      </MoreMenu>
    </>
  );
}

/** There is nothing to turn on, so Strander stays offline. */
function NotOnGitHub({
  name,
  place,
}: {
  readonly name: string;
  readonly place: GitHubPlace | null;
}) {
  return (
    <div className={styles.guide}>
      <h3>This repository isn’t on GitHub</h3>
      <p>
        {place
          ? `The remote “${place.remote}” of ${name} is ${place.host ? `on ${place.host}` : "not on a server"}. Strander shows the pull requests of GitHub alone for now.`
          : `${name} has no remote yet. Its pull requests are here once it is on GitHub.`}
      </p>
    </div>
  );
}

function Listed({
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
