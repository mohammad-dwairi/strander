import { Button, Buttons } from "../../../components/controls";
import type { GitHubProblemProps } from "./github-problem";

export function Steps({
  onAgain,
  onTerminal,
}: Omit<GitHubProblemProps, "error">) {
  return (
    <Buttons>
      <Button onPress={onAgain}>Look again</Button>
      <Button kind="primary" onPress={onTerminal}>
        Open the terminal
      </Button>
    </Buttons>
  );
}
