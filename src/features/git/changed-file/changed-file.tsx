import { ListBoxItem } from "react-aria-components";
import type { GitChange } from "../../../ipc/types/git-change";
import { FileIcon, foldersTo, nameOf } from "../../../records/codebase";
import { changeWords, colourOf } from "../../../records/git";
import git from "../git.module.css";
import styles from "../history/history-panel.module.css";

/** A row of a list of files, with what happened to the file. */
export function ChangedFile({
  change: { path, kind },
}: {
  readonly change: GitChange;
}) {
  return (
    <ListBoxItem
      id={path}
      textValue={`${path}, ${changeWords[kind]}`}
      className={styles.fileRow}
    >
      <FileIcon name={nameOf(path)} />
      <span className={git.file} data-change={colourOf(kind)}>
        {nameOf(path)}
      </span>
      <span className={git.folder}>{foldersTo(path).at(-1)}</span>
      <span className={git.kind}>{changeWords[kind]}</span>
    </ListBoxItem>
  );
}
