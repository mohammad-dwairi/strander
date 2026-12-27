import { ListBox, ListLayout, Virtualizer } from "react-aria-components";
import { DiffView } from "../../components/code/DiffView";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { FileOfPullRequest } from "../../ipc/types/FileOfPullRequest";
import type { PullRequestRead } from "../../ipc/types/PullRequestRead";
import { nameOf } from "../code/places";
import { ChangedFile } from "../git/ChangedFile";
import { GitError } from "../git/GitProblem";
import styles from "./GitHub.module.css";
import { usePullRequestFile, usePullRequestFiles } from "./queries";

const ROW_HEIGHT = 24;

export interface PullRequestFilesProps {
  readonly codebase: CodebaseOfProject;
  readonly pull: PullRequestRead;
  /** The way of the chosen file, or nothing for the first one. */
  readonly path?: string;
  readonly onPath: (path: string) => void;
}

/** The files that a pull request changes, and what it changes in the chosen one. */
export function PullRequestFiles({
  codebase,
  pull,
  path,
  onPath,
}: PullRequestFilesProps) {
  const { data, error, refetch } = usePullRequestFiles(codebase, pull);
  if (error)
    return (
      <div className={styles.problem}>
        <GitError
          error={error}
          actions={[{ name: "Try again", onPress: () => void refetch() }]}
        />
      </div>
    );
  if (!data) return <p className={styles.note}>Asking GitHub…</p>;
  const chosen = data.files.find((file) => file.path === path);
  // A remark can be about a file that is as it was again.
  const shown = path === undefined ? data.files[0] : chosen;
  return (
    <div className={styles.columns}>
      <div className={styles.files}>
        <div className={styles.rows}>
          <Virtualizer
            layout={ListLayout}
            layoutOptions={{ rowSize: ROW_HEIGHT }}
          >
            <ListBox
              aria-label="Files of the pull request"
              items={data.files.map((file) => ({ ...file, id: file.path }))}
              className={styles.list}
              selectionMode="single"
              selectionBehavior="replace"
              disallowEmptySelection
              selectedKeys={shown ? [shown.path] : []}
              onSelectionChange={(keys) => {
                const [key] = keys === "all" ? [] : keys;
                if (key !== undefined) onPath(String(key));
              }}
              renderEmptyState={() => (
                <p className={styles.note}>It changes no files.</p>
              )}
            >
              {(file: FileOfPullRequest) => <ChangedFile change={file} />}
            </ListBox>
          </Virtualizer>
        </div>
        {data.isCut && (
          <p className={styles.note}>
            It changes more files than these. Open it on GitHub to see all.
          </p>
        )}
      </div>
      <div className={styles.diff}>
        {shown ? (
          <OneFile
            key={shown.path}
            codebase={codebase}
            pull={pull}
            base={data.base}
            file={shown}
          />
        ) : (
          path !== undefined && (
            <p className={styles.note}>
              This pull request does not change {nameOf(path)} any more.
            </p>
          )
        )}
      </div>
    </div>
  );
}

function OneFile({
  codebase,
  pull: { head, from, into },
  base,
  file,
}: {
  readonly codebase: CodebaseOfProject;
  readonly pull: PullRequestRead;
  readonly base: string;
  readonly file: FileOfPullRequest;
}) {
  const { data, error, refetch } = usePullRequestFile(
    codebase,
    { base, head },
    file,
  );
  if (error)
    return (
      <div className={styles.problem}>
        <GitError
          error={error}
          actions={[{ name: "Try again", onPress: () => void refetch() }]}
        />
      </div>
    );
  if (!data) return <p className={styles.note}>Asking GitHub…</p>;
  const before = file.pathBefore ? `${into}, ${file.pathBefore}` : into;
  return (
    <DiffView
      name={nameOf(file.path)}
      before={data.before ?? ""}
      now={data.after ?? ""}
      sides={{ before, now: from }}
    />
  );
}
