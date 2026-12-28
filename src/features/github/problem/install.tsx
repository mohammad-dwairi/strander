import { Banner, Button } from "../../../components/controls";
import { useOpenGhPage } from "../../../records/pull-request";
import { errorWords } from "../../../records/words";
import styles from "../github.module.css";
import { Command } from "./command";
import type { GitHubProblemProps } from "./github-problem";
import { Steps } from "./steps";

/** How to get `gh`, and how to sign in with it. */
export function Install({
  onAgain,
  onTerminal,
}: Omit<GitHubProblemProps, "error">) {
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
