import { Icon } from "../../../components/controls";
import type { CommandError } from "../../../ipc/types/command-error";
import { GitError } from "../../git";
import styles from "../github.module.css";
import { Command } from "./command";
import { Install } from "./install";
import { Steps } from "./steps";

/** What the person can do in the terminal about something that stands between Strander and GitHub. */
const obstacles: Record<
  string,
  { title: string; words: string; command: string }
> = {
  "github.not-signed-in": {
    title: "gh isn’t signed in",
    words:
      "Strander found gh on this Mac, but it has no account yet, or its key has expired. Sign in, and it opens your browser and asks you there.",
    command: "gh auth login",
  },
  "github.no-scope": {
    title: "gh may not read pull requests",
    words:
      "The key of gh does not allow it to read this repository. gh can ask GitHub for a key that does.",
    command: "gh auth refresh --hostname github.com --scopes repo",
  },
  "github.single-sign-on": {
    title: "The organization asks for its single sign-on",
    words:
      "GitHub shows this repository to gh once you allow it there. gh opens your browser for it.",
    command: "gh auth refresh --hostname github.com",
  },
  "github.not-shown": {
    title: "GitHub doesn’t show you this repository",
    words:
      "The account that gh uses has no access to it. Ask somebody who manages it for access, or switch to another account of yours.",
    command: "gh auth switch --hostname github.com",
  },
};

export interface GitHubProblemProps {
  readonly error: CommandError;
  /** Asks GitHub again. */
  readonly onAgain: () => void;
  readonly onTerminal: () => void;
}

/** Why GitHub could not be asked, and what the person can do about it. */
export function GitHubProblem({
  error,
  onAgain,
  onTerminal,
}: GitHubProblemProps) {
  if (error.code === "github.no-gh")
    return <Install onAgain={onAgain} onTerminal={onTerminal} />;
  const obstacle = obstacles[error.code];
  if (!obstacle)
    return (
      <div className={styles.problem}>
        <GitError
          error={error}
          actions={[{ name: "Try again", onPress: onAgain }]}
        />
      </div>
    );
  return (
    <div role="alert" className={styles.guide}>
      <h3 className={styles.obstacle}>
        <Icon name="warning" />
        {obstacle.title}
      </h3>
      <p>{obstacle.words}</p>
      <Command text={obstacle.command} />
      <Steps onAgain={onAgain} onTerminal={onTerminal} />
    </div>
  );
}
