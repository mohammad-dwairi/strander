import {
  type CodeFiles,
  nameOf,
  useCodeFiles,
} from "../../../records/codebase";
import styles from "./file-page.module.css";

/** Names the files that could not be saved, also when they are not on screen. */
export function UnsavedFiles({ files }: { readonly files: CodeFiles }) {
  const failed = [...useCodeFiles(files).values()].filter(
    ({ isUnsaved, error }) => isUnsaved && error,
  );
  if (failed.length === 0) return null;
  return (
    <span className={styles.unsaved}>
      Not saved: {failed.map(({ path }) => nameOf(path)).join(", ")}
    </span>
  );
}
