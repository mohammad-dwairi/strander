import { Banner } from "../../../components/controls";
import { type CodeFiles, useCodeFiles } from "../../../records/codebase";
import { errorWords } from "../../../records/words";
import styles from "./file-page.module.css";

/** Why an open file could not be read or saved, and what the person can do about it. */
export function FileProblem({
  id,
  files,
}: {
  readonly id: string;
  readonly files: CodeFiles;
}) {
  const file = useCodeFiles(files).get(id);
  if (!file?.error) return null;
  return (
    <div className={styles.note}>
      {file.error.code === "code.changed" ? (
        <Banner
          actions={[
            { name: "Keep mine", onPress: () => void files.keepMine(id) },
            {
              name: "Take the file’s",
              onPress: () => void files.takeTheirs(id),
            },
          ]}
        >
          {errorWords(file.error)}
        </Banner>
      ) : (
        <Banner
          onRetry={() =>
            void (file.isUnsaved ? files.save(id) : files.check(id))
          }
        >
          {errorWords(file.error)}
        </Banner>
      )}
    </div>
  );
}
