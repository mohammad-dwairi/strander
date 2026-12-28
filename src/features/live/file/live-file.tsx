import { use, useEffect } from "react";
import { FileLinksContext, linesAt } from "../../../components/links";
import type { CodebaseOfProject } from "../../../ipc/types/codebase-of-project";
import { FileIcon, nameOf } from "../../../records/codebase";
import { Controls, Nothing, Part, useIsCompact } from "../part";
import { Start } from "./start";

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
