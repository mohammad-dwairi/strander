import { useState } from "react";
import { Icon } from "../../../components/controls";
import type { LinesAt } from "../../../components/links";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { nameOf } from "../../../records/codebase";
import styles from "../live.module.css";
import { Shown } from "./shown";
import { StillRight } from "./still-right";
import { useFollowed } from "./use-followed";

/** How many lines are shown, so that a document stays one. All of them are in the tab of the file. */
const MOST = 60;

export interface LiveLinesProps {
  readonly codebase: CodebaseOfProject;
  readonly path: string;
  /** The file as the disk has it. */
  readonly text: string;
  readonly at: LinesAt;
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
