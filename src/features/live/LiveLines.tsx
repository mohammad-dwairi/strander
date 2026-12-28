import { use, useMemo, useState } from "react";
import { CodePreview } from "../../components/code/CodePreview";
import {
  followLines,
  type LineRange,
  linesOf,
} from "../../components/code/followLines";
import { Icon } from "../../components/Icon";
import { type LinesAt, withLines } from "../../components/markdown/fileLinks";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import { nameOf } from "../code/places";
import { useCommitFile, useGitState } from "../git/queries";
import styles from "./Live.module.css";
import { Controls } from "./Part";

/** How many lines are shown, so that a document stays one. All of them are in the tab of the file. */
const MOST = 60;

export interface LiveLinesProps {
  readonly codebase: CodebaseOfProject;
  readonly path: string;
  /** The file as the disk has it. */
  readonly text: string;
  readonly at: LinesAt;
}

/** What is shown of the lines that a link names: where they are by now, and whether they are still what they were. */
export function useFollowed({ codebase, path, text, at }: LiveLinesProps) {
  const { from, to, commit } = at;
  const { data, isPending } = useCommitFile(codebase, commit, path);
  const then = data?.after ?? undefined;
  return useMemo(() => {
    if (commit && isPending) return undefined;
    const followed =
      then === undefined ? undefined : followLines(then, text, { from, to });
    if (followed) return { ...followed, isKnown: true };
    const lines = linesOf(text, { from, to });
    const now: LineRange | undefined =
      lines.length > 0 ? { from, to: from + lines.length - 1 } : undefined;
    // A commit that is not in this repository says nothing about these lines.
    return { now, isChanged: false, lines, isKnown: !commit };
  }, [commit, from, isPending, text, then, to]);
}

/** Some lines of a file of the code, which are followed when the file changes around them. */
export function LiveLines(props: LiveLinesProps) {
  const { codebase, path } = props;
  const followed = useFollowed(props);
  const [isDiff, setDiff] = useState(false);
  if (!followed) return <div aria-busy className={styles.waiting} />;
  const { now, isChanged, lines, isKnown } = followed;
  const all = isDiff || !now ? lines : lines.filter((one) => one.number);
  const shown = all
    .slice(0, MOST)
    .map((one) => (isDiff || !now ? one : { ...one, change: undefined }));
  return (
    <>
      {isChanged && (
        <div role="status" className={styles.changed}>
          <Icon name="warning" />
          <span>
            {now
              ? "Changed since this was written"
              : "These lines are gone since this was written"}
          </span>
          {now && (
            <button type="button" onClick={() => setDiff(!isDiff)}>
              {isDiff ? "Hide changes" : "Show changes"}
            </button>
          )}
          {now && <StillRight codebase={codebase} path={path} now={now} />}
        </div>
      )}
      {shown.length > 0 ? (
        <div className={styles.code}>
          <Shown name={nameOf(path)} lines={shown} />
        </div>
      ) : (
        <p className={styles.rest}>The file ends before these lines.</p>
      )}
      {all.length > MOST && (
        <p className={styles.rest}>{all.length - MOST} more lines</p>
      )}
      {!isKnown && (
        <p className={styles.rest}>
          The commit that this was written on is not in this repository, so the
          lines can be others by now.
        </p>
      )}
    </>
  );
}

function Shown({
  name,
  lines,
}: {
  readonly name: string;
  readonly lines: Parameters<typeof CodePreview>[0]["lines"] & object;
}) {
  // The same lines are not drawn anew each time that the file is read.
  const key = JSON.stringify(lines);
  const same = useMemo(() => JSON.parse(key) as typeof lines, [key]);
  return <CodePreview name={name} text="" lines={same} />;
}

/** Says that the text is right about the lines as they are now. They are counted in the last commit from then on. */
function StillRight({
  codebase,
  path,
  now,
}: {
  readonly codebase: CodebaseOfProject;
  readonly path: string;
  readonly now: LineRange;
}) {
  const { href, onChange } = use(Controls);
  const { data: git } = useGitState(onChange ? codebase : undefined);
  if (!onChange || !git?.head) return null;
  const { head, changes, isCut } = git;
  if (isCut || changes.some((change) => change.path === path))
    return <span className={styles.later}>Not committed yet</span>;
  return (
    <button
      type="button"
      onClick={() => onChange(withLines(href, { ...now, commit: head }))}
    >
      The text is still right
    </button>
  );
}
