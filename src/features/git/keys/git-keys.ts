import { useKeys } from "../../../components/keymap";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import type { CodeFiles } from "../../../records/codebase";
import { type GitTask, useGitTasks } from "../../../records/git";

export interface GitKeysProps {
  readonly codebase: CodebaseOfProject;
  readonly files: CodeFiles;
  /** Whether something is in front of the window, so that a key does nothing behind it. */
  readonly isCovered: boolean;
  /** Called before something is done, to show where it is told how it goes. */
  readonly onStart: () => void;
}

/** The keys that pull and push, wherever the person is in the project of a codebase. */
export function GitKeys({ codebase, files, isCovered, onStart }: GitKeysProps) {
  const tasks = useGitTasks(codebase, files);
  const run = (task: GitTask) => {
    onStart();
    void tasks.run(task);
  };
  useKeys({
    pull: isCovered ? undefined : () => run({ do: "pull", kind: "usual" }),
    push: isCovered ? undefined : () => run({ do: "push" }),
  });
  return null;
}
