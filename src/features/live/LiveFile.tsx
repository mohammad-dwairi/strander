import { use, useEffect } from "react";
import { CodePreview } from "../../components/code/CodePreview";
import {
  FileLinksContext,
  type LinesAt,
  linesAt,
} from "../../components/markdown/fileLinks";
import type { CodebaseOfProject } from "../../ipc/types/CodebaseOfProject";
import { FileIcon } from "../code/FileIcon";
import { nameOf } from "../code/places";
import { useCodeText } from "../code/queries";
import { errorWords } from "../words";
import styles from "./Live.module.css";
import { LiveLines } from "./LiveLines";
import { Controls, Nothing, Part, useIsCompact } from "./Part";

/** How many lines of a file are shown. All of them are in its tab. */
const LINES = 14;

export interface LiveFileProps {
  /** The name of the folder of a codebase and the way in it, such as `shop/src/Price.java`. */
  readonly file: string;
  readonly words: string;
  /** Those with that name, which can be more than one. */
  readonly codebases: readonly CodebaseOfProject[];
}

/** The start of a file of the code, as the disk has it. */
export function LiveFile({ file, words, codebases }: LiveFileProps) {
  const links = use(FileLinksContext);
  const at = linesAt(use(Controls).href);
  const isCompact = useIsCompact();
  const ask = links?.ask;
  useEffect(() => ask?.([file]), [ask, file]);
  const state = links?.states.get(file);
  const slash = file.indexOf("/");
  const path = file.slice(slash + 1);
  if (state === "gone")
    return <Nothing words={words}>The file is gone.</Nothing>;
  if (state === "unlinked")
    return (
      <Nothing words={words}>
        {file.slice(0, slash)} is not linked to this project.
      </Nothing>
    );
  const folder = path.slice(0, Math.max(0, path.lastIndexOf("/")));
  // They can be elsewhere in the file by now, which the lines themselves show.
  const linesWords =
    at &&
    isCompact &&
    (at.from === at.to ? `Line ${at.from}` : `Lines ${at.from} to ${at.to}`);
  return (
    <Part
      icon={<FileIcon name={nameOf(path)} />}
      knot="kind-code"
      title={nameOf(path)}
      fact={
        <>
          <span>{folder}</span>
          {linesWords && <span>{linesWords}</span>}
        </>
      }
      onOpen={() => links?.open(file, at?.from)}
    >
      {state === "there" && <Start codebases={codebases} path={path} at={at} />}
    </Part>
  );
}

function Start({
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
