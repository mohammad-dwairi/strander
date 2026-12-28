import { Fragment } from "react";
import styles from "./file-path.module.css";

export interface FilePathProps {
  /** The name of the codebase. */
  readonly codebase: string;
  readonly path: string;
}

/** Where the file on screen is, from its codebase to its name. */
export function FilePath({ codebase, path }: FilePathProps) {
  return (
    <div role="group" aria-label="Path of the file" className={styles.path}>
      <span className={styles.codebase}>{codebase}</span>
      {path.split("/").map((step, depth) => (
        <Fragment key={depth}>
          <span aria-hidden>›</span>
          <span className={styles.step}>{step}</span>
        </Fragment>
      ))}
    </div>
  );
}
