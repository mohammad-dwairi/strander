import { Marked } from "../../../components/lists";
import type { Result } from "../results";
import styles from "../results/search-dialog.module.css";

/** What was found, in a row. */
export function Found({ result }: { readonly result: Result }) {
  const { icon, name, nameMarks = [], project } = result;
  return (
    <>
      {icon}
      {name && (
        <span className={styles.name}>
          <Marked text={name} marks={nameMarks} />
        </span>
      )}
      <span className={styles.text}>
        <Marked text={result.text} marks={result.marks} />
      </span>
      <span className={styles.where}>
        <Marked text={result.where} marks={result.whereMarks} />
      </span>
      {project && (
        <span className={styles.project}>
          <Marked text={project} marks={[]} />
        </span>
      )}
    </>
  );
}
