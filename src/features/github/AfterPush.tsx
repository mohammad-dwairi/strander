import { Button, IconButton } from "../../components/Button";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import styles from "./GitHub.module.css";
import { useStartAfterPush } from "./queries";

export interface AfterPushProps {
  readonly codebase: CodebaseOfProject;
  readonly branch: string | null;
  /** When it was pushed, so that GitHub is asked once for each time. */
  readonly pushedAt: number;
  readonly onCreate: () => void;
  readonly onOpen: (number: number) => void;
  readonly onDismiss: () => void;
}

/** Offers what usually comes after a push: a pull request, or the one that is there. It says nothing when it cannot tell. */
export function AfterPush({
  codebase,
  branch,
  pushedAt,
  onCreate,
  onOpen,
  onDismiss,
}: AfterPushProps) {
  const { data } = useStartAfterPush(codebase, branch, pushedAt);
  if (data?.is !== "ready" && data?.is !== "open") return null;
  return (
    <div className={styles.offer}>
      {data.is === "ready" ? (
        <Button icon="pull-request" onPress={onCreate}>
          Create pull request…
        </Button>
      ) : (
        <Button icon="pull-request" onPress={() => onOpen(data.number)}>
          {`Open #${data.number}`}
        </Button>
      )}
      <IconButton icon="close" label="Dismiss" onPress={onDismiss} />
    </div>
  );
}
