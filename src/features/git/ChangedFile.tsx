import { ListBoxItem } from "react-aria-components";
import type { GitChange } from "../../ipc/types/GitChange";
import { FileIcon } from "../code/FileIcon";
import { foldersTo, nameOf } from "../code/places";
import { changeWords, colourOf } from "./changes";
import git from "./Git.module.css";
import styles from "./HistoryPanel.module.css";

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
