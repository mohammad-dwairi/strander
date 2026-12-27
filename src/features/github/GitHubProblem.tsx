import { useRef, useState } from "react";
import { Banner } from "../../components/Banner";
import { Button, IconButton } from "../../components/Button";
import { Buttons } from "../../components/Buttons";
import { copyText } from "../../components/copyText";
import { Icon } from "../../components/Icon";
import type { CommandError } from "../../ipc/types/CommandError";
import { GitError } from "../git/GitProblem";
import { errorWords } from "../words";
import styles from "./GitHub.module.css";
import { useOpenGhPage } from "./queries";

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

/** How to get `gh`, and how to sign in with it. */
function Install({ onAgain, onTerminal }: Omit<GitHubProblemProps, "error">) {
  const page = useOpenGhPage();
  return (
    <div className={styles.guide}>
      <p>
        Strander asks GitHub with gh, GitHub’s own command-line tool. Your key
        stays with gh, and Strander never sees it. It is not on this Mac yet.
      </p>
      <h3>1. Install gh</h3>
      <Command text="brew install gh" />
      <p className={styles.small}>
        This needs Homebrew. Without it, download gh from GitHub.
      </p>
      <div>
        <Button icon="open" onPress={() => page.mutate()}>
          Open the download page
        </Button>
      </div>
      {page.error && <Banner>{errorWords(page.error)}</Banner>}
      <h3>2. Sign in</h3>
      <Command text="gh auth login" />
      <p className={styles.small}>It opens your browser and asks you there.</p>
      <Steps onAgain={onAgain} onTerminal={onTerminal} />
    </div>
  );
}

function Steps({ onAgain, onTerminal }: Omit<GitHubProblemProps, "error">) {
  return (
    <Buttons>
      <Button onPress={onAgain}>Look again</Button>
      <Button kind="primary" onPress={onTerminal}>
        Open the terminal
      </Button>
    </Buttons>
  );
}

/** Something to type in the terminal. Strander never types it there itself. */
function Command({ text }: { readonly text: string }) {
  const shown = useRef<HTMLElement>(null);
  const [isCopied, setCopied] = useState(false);
  return (
    <div className={styles.command}>
      <code ref={shown}>{text}</code>
      <IconButton
        icon={isCopied ? "check" : "copy"}
        label={isCopied ? "Copied" : "Copy command"}
        onPress={() => setCopied(copyText(text, shown.current!))}
      />
    </div>
  );
}
