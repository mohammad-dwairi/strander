import { CodePreview } from "../../../components/code";
import type { LinesAt } from "../../../components/links";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { nameOf, useCodeText } from "../../../records/codebase";
import { errorWords } from "../../../records/words";
import styles from "../live.module.css";
import { LiveLines } from "./live-lines";

/** How many lines of a file are shown. All of them are in its tab. */
const LINES = 14;

export function Start({
  codebases: [codebase, ...others],
  path,
  at,
}: {
  readonly codebases: readonly CodebaseOfProject[];
  readonly path: string;
  readonly at?: LinesAt;
}) {
  const { data, error } = useCodeText(codebase, path, { isWatched: true });
  if (error && others.length > 0)
    return <Start key={others[0].id} codebases={others} path={path} at={at} />;
  if (error) return <p className={styles.rest}>{errorWords(error)}</p>;
  if (!data) return <div aria-busy className={styles.waiting} />;
  if (at)
    return (
      <LiveLines codebase={codebase} path={path} text={data.text} at={at} />
    );
  const lines = data.text.split(/\r\n|\r|\n/);
  const more = lines.length - LINES;
  return (
    <>
      <div className={styles.code}>
        <CodePreview
          name={nameOf(path)}
          text={lines.slice(0, LINES).join("\n")}
        />
      </div>
      {more > 0 && (
        <p className={styles.rest}>
          {more.toLocaleString("en")} more {more === 1 ? "line" : "lines"}
        </p>
      )}
    </>
  );
}
