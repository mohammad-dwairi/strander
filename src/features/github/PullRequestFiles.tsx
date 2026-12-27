import { ListBox, ListLayout, Virtualizer } from "react-aria-components";
import type { ReactNode } from "react";
import { v7 as newId } from "uuid";
import {
  type DiffNote,
  type DiffNotes,
  DiffView,
} from "../../components/code/DiffView";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import type { FileOfPullRequest } from "../../ipc/types/FileOfPullRequest";
import type { PullRequestRead } from "../../ipc/types/PullRequestRead";
import type { DiffSide } from "../../ipc/types/DiffSide";
import type { ReviewSpot } from "../../ipc/types/ReviewSpot";
import { nameOf } from "../code/places";
import { ChangedFile } from "../git/ChangedFile";
import { GitError } from "../git/GitProblem";
import styles from "./GitHub.module.css";
import type { ReviewProps } from "./PullRequestOverview";
import { CommentForm, OneRemark, OwnComment } from "./Remarks";
import { usePullRequestFile, usePullRequestFiles } from "./queries";

const ROW_HEIGHT = 24;

export interface PullRequestFilesProps extends ReviewProps {
  readonly codebase: CodebaseOfProject;
  readonly pull: PullRequestRead;
  /** The way of the chosen file, or nothing for the first one. */
  readonly path?: string;
  readonly onPath: (path: string) => void;
  readonly now: Date;
}

/** The files that a pull request changes, and what it changes in the chosen one. */
export function PullRequestFiles({
  codebase,
  pull,
  path,
  onPath,
  ...rest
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
            {...rest}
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

interface OneFileProps extends ReviewProps {
  readonly codebase: CodebaseOfProject;
  readonly pull: PullRequestRead;
  readonly base: string;
  readonly file: FileOfPullRequest;
  readonly now: Date;
}

function OneFile(props: OneFileProps) {
  const { codebase, pull, base, file } = props;
  const { head, from, into } = pull;
  const notes = useNotes(props);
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
      notes={notes}
    />
  );
}

/** What was said of the lines of a file, what the person wants to say, and where they can say more. */
function useNotes({
  codebase,
  pull,
  file: { path, hunks },
  now,
  review,
  writing,
  onWrite,
  onStop,
}: OneFileProps): DiffNotes {
  const { number, head, state } = pull;
  const all = new Map<string, DiffNote & { content: ReactNode[] }>();
  const put = (side: DiffSide, line: number, content: ReactNode) => {
    const key = `${side} ${line}`;
    const there = all.get(key) ?? { side, line, content: [] };
    there.content.push(content);
    all.set(key, there);
  };
  pull.remarks.forEach((remark, at) => {
    if (remark.path === path && remark.line !== null && !remark.isOutdated)
      put(
        remark.side,
        remark.line,
        <OneRemark key={`${remark.at} ${at}`} remark={remark} now={now} />,
      );
  });
  // Lines of an older commit can be others by now, so what is about these stands in the overview alone.
  const isHere = (spot: ReviewSpot) =>
    spot.path === path && spot.commit === head;
  const isOpen = (id: string) => writing.some((one) => one.id === id);
  for (const comment of review?.comments ?? [])
    if (isHere(comment) && !isOpen(comment.id))
      put(
        comment.side,
        comment.to,
        <OwnComment
          key={comment.id}
          codebase={codebase}
          number={number}
          comment={comment}
          onEdit={onWrite}
        />,
      );
  for (const open of writing)
    if (isHere(open.spot))
      put(
        open.spot.side,
        open.spot.to,
        <CommentForm
          key={open.id}
          codebase={codebase}
          number={number}
          open={open}
          onChange={onWrite}
          onClose={() => onStop(open.id)}
        />,
      );
  return {
    all: [...all.values()],
    takes: (side, line) =>
      state === "open" &&
      hunks.some((hunk) => {
        const [start, count] =
          side === "before"
            ? [hunk.before, hunk.beforeCount]
            : [hunk.after, hunk.afterCount];
        return line >= start && line < start + count;
      }),
    onLines: ({ side, from, to }) =>
      onWrite({
        id: newId(),
        spot: { commit: head, path, side, from, to },
        text: "",
      }),
    refusal:
      state === "open"
        ? "GitHub takes comments on the changed lines and the three around them alone."
        : "This pull request is not open any more.",
  };
}
